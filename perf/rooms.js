import http from 'k6/http';
import { scenario } from 'k6/execution';
import { Counter, Gauge, Rate, Trend } from 'k6/metrics';
import { setInterval, clearInterval, setTimeout, clearTimeout } from 'k6/timers';
import { WebSocket } from 'k6/websockets';

const rooms = Number(__ENV.ROOMS || 20);
const playersPerRoom = 5;
const rounds = 10;
const origin = __ENV.ORIGIN;
const base = (__ENV.BASE_URL || '').replace(/\/$/, '');
const playlistId = __ENV.PLAYLIST_ID;
const uuid = /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;
const roster = JSON.parse(open(__ENV.PLAYERS_FILE || './players.json'));
const run = roster[0]?.nickname?.slice(3, 11);

if (!/^https?:\/\/[^/?#]+$/.test(base) || !origin || !uuid.test(playlistId) ||
    !Number.isInteger(rooms) || rooms < 1 || rooms > 20 || roster.length !== 100 ||
    !/^[a-z0-9]{8}$/.test(run) || new Set(roster.map(p => p.userId)).size !== roster.length ||
    roster.some((p, i) => p.nickname !== `k6-${run}-${String(i + 1).padStart(3, '0')}` ||
      !uuid.test(p.userId) || !/^[a-f0-9]{64}$/.test(p.refreshToken))) {
  throw new Error('Check BASE_URL, ORIGIN, PLAYLIST_ID, ROOMS and the seed manifest');
}

const latency = new Trend('match_event_latency', true);
const failure = new Rate('room_failed');
const finished = new Counter('rooms_finished');
const playerRounds = new Counter('player_rounds_finished');
const active = new Gauge('room_active');

export const options = {
  scenarios: { rooms: { executor: 'per-vu-iterations', vus: rooms, iterations: 1, maxDuration: '12m' } },
  discardResponseBodies: true,
  throw: true,
  systemTags: ['method', 'status', 'name', 'scenario'],
  summaryTrendStats: ['min', 'med', 'p(95)', 'max'],
  thresholds: {
    http_req_duration: ['p(95)<300'],
    http_req_failed: ['rate<0.01'],
    match_event_latency: ['min>=0', 'max<200'],
    room_failed: ['rate<0.01'],
    rooms_finished: [`count==${rooms}`],
    player_rounds_finished: [`count==${rooms * rounds * playersPerRoom}`],
  },
};

async function request(method, path, status, { payload, token, refresh, audio = false } = {}) {
  const name = audio ? '/api/v1/audio/{token}' : path;
  let response;
  try {
    response = await http.asyncRequest(method, base + path, payload ? JSON.stringify(payload) : null, {
      headers: {
        Origin: origin,
        ...(payload && { 'Content-Type': 'application/json' }),
        ...(token && { Authorization: `Bearer ${token}` }),
        ...(refresh && { Cookie: `meloo_refresh=${refresh}` }),
      },
      ...(refresh && { jar: new http.CookieJar() }),
      timeout: '10s', redirects: 0, tags: { name },
      responseType: audio ? 'none' : 'text',
      responseCallback: http.expectedStatuses(status),
    });
  } catch (_) {
    throw new Error(`${name}: transport failure`);
  }
  if (response.status !== status) throw new Error(`${name}: HTTP ${response.status}`);
  if (!audio) {
    try {
      return response.json();
    } catch (_) {
      throw new Error(`${name}: expected JSON`);
    }
  }
}

function preload(event) {
  const path = event.audioClip?.url;
  if (!/^\/api\/v1\/audio\/[A-Za-z0-9_.~-]+$/.test(path)) throw new Error('Invalid audio URL');
  return request('GET', path, 200, { audio: true });
}

function play(roomId, sessions, tags) {
  return new Promise((resolve, reject) => {
    const ownPlayers = new Set(sessions.map(s => s.user.id));
    const clients = [];
    const ready = new Set();
    let closed = false, inMatch = false;

    const end = error => {
      if (closed) return;
      closed = true;
      clearTimeout(deadline);
      clearTimeout(lobbyDeadline);
      clearInterval(sync);
      if (inMatch) active.add(0, tags);
      for (const c of clients) c.ws.close();
      if (error) reject(error);
      else resolve();
    };
    const deadline = setTimeout(() => end(new Error('Timed out waiting for all rounds')), 660000);
    const lobbyDeadline = setTimeout(() => end(new Error('Timed out connecting or setting ready')), 20000);
    // The simple STOMP broker does not return subscription receipts. RESYNC_STATE confirms
    // the private subscription. Retry this read-only command until the lobby is connected.
    const sync = setInterval(() => {
      for (const c of clients) {
        if (c.connected && !c.synced) c.command('resync', {});
      }
    }, 500);

    for (const [index, session] of sessions.entries()) {
      const ws = new WebSocket(base.replace(/^http/, 'ws') + '/ws', 'v12.stomp', { headers: { Origin: origin } });
      const send = (frame, headers, body = '') => ws.send(`${frame}\n${headers}\n\n${body}\0`);
      const c = {
        ws, started: new Set(), ended: new Set(), audio: new Set(), listened: new Set(),
        connected: false, synced: false,
        command: (action, payload) => send('SEND',
          `destination:/app/rooms/${roomId}/${action}\ncontent-type:application/json`, JSON.stringify(payload)),
      };
      clients.push(c);
      let buffer = '';

      ws.onopen = () => send('CONNECT', `accept-version:1.2\nheart-beat:0,0\nAuthorization:Bearer ${session.accessToken}`);
      ws.onerror = () => end(new Error('WebSocket failure'));
      ws.onclose = () => end(new Error('WebSocket closed before match completed'));
      ws.onmessage = message => {
        const receivedAt = Date.now();
        buffer += String(message.data);
        try {
          let separator;
          while (!closed && (separator = buffer.indexOf('\0')) !== -1) {
            const frame = buffer.slice(0, separator).trimStart();
            buffer = buffer.slice(separator + 1);
            const [command] = frame.split('\n', 1);
            if (command === 'CONNECTED') {
              const topic = `/topic/rooms/${roomId}`;
              [`${topic}/lobby`, `${topic}/round`, `${topic}/scoreboard`, '/user/queue/errors', '/user/queue/private']
                .forEach((destination, i) => send('SUBSCRIBE', `id:${i}\ndestination:${destination}\nack:auto`));
              c.connected = true;
            } else if (command === 'ERROR') {
              throw new Error('STOMP ERROR');
            } else if (command === 'MESSAGE') {
              let event;
              try {
                event = JSON.parse(frame.slice(frame.indexOf('\n\n') + 2));
              } catch (_) {
                throw new Error('Invalid STOMP JSON');
              }
              onEvent(c, index, event, receivedAt).catch(end);
            }
          }
        } catch (error) {
          end(error);
        }
      };
    }

    async function onEvent(c, index, event, receivedAt) {
      const roundNo = event.roundNo;
      if (event.type === 'ERROR' || event.type === 'MATCH_EARLY_ENDED') {
        const code = /^[A-Z_]+$/.test(event.code) ? event.code : event.type;
        throw new Error(`Room rejected gameplay (${code})`);
      }
      if (['ROUND_PREPARE', 'ROUND_START', 'ROUND_END', 'MATCH_FINISHED'].includes(event.type)) {
        const emittedAt = Date.parse(event.serverTime);
        if (!Number.isFinite(emittedAt)) throw new Error('Missing serverTime');
        latency.add(receivedAt - emittedAt, { event: event.type });
      }
      if (event.type === 'RESYNC_STATE' && event.room?.roomId === roomId && !c.synced) {
        c.synced = true;
        if (clients.every(player => player.synced)) {
          clearInterval(sync);
          for (const guest of clients.slice(1)) guest.command('ready', { ready: true });
        }
      } else if (event.type === 'PLAYER_READY_CHANGED' && index === 0 && event.isReady &&
                 ownPlayers.has(event.userId) && event.userId !== sessions[0].user.id) {
        ready.add(event.userId);
        if (ready.size === playersPerRoom - 1 && !c.startSent) {
          c.startSent = true;
          clearTimeout(lobbyDeadline);
          c.command('start', {});
        }
      } else if (event.type === 'ROUND_AUDIO_CLIP') {
        await preload(event);
        if (closed) return;
        c.audio.add(roundNo);
        if (!c.started.has(roundNo)) c.command('prepared', { roundNo });
      } else if (event.type === 'ROUND_START' && !c.started.has(roundNo)) {
        c.started.add(roundNo);
        if (roundNo === 1 && clients.every(player => player.started.has(1))) {
          active.add(1, tags);
          inMatch = true;
        }
        c.command('listen-more', { roundNo, currentLevel: 2 });
      } else if (event.type === 'LISTEN_MORE_RESPONSE') {
        await preload(event);
        if (closed) return;
        c.listened.add(roundNo);
      } else if (event.type === 'ROUND_END' && !c.ended.has(roundNo)) {
        if (roundNo < 1 || roundNo > rounds || !c.started.has(roundNo) || !c.audio.has(roundNo) ||
            !c.listened.has(roundNo) || event.results?.length !== playersPerRoom) {
          throw new Error('Incomplete player round');
        }
        c.ended.add(roundNo);
        playerRounds.add(1);
        if (roundNo === rounds && inMatch) {
          active.add(0, tags);
          inMatch = false;
        }
      } else if (event.type === 'MATCH_FINISHED') {
        c.finished = event.rankings?.length === playersPerRoom &&
          event.rankings.every(p => ownPlayers.has(p.userId) && !p.left);
      }
      if (clients.every(player => player.finished && player.ended.size === rounds)) end();
    }
  });
}

export default async function () {
  const roomIndex = scenario.iterationInTest;
  const tags = { room: String(roomIndex + 1) };
  try {
    const first = roomIndex * playersPerRoom;
    const sessions = await Promise.all(roster.slice(first, first + playersPerRoom).map(async player => {
      const session = await request('POST', '/api/v1/auth/refresh', 200, { refresh: player.refreshToken });
      if (session.user?.id !== player.userId || session.user.kind !== 'GUEST' || !session.accessToken) {
        throw new Error('Unexpected refresh identity');
      }
      return session;
    }));
    const room = await request('POST', '/api/v1/rooms', 201, {
      token: sessions[0].accessToken, payload: { roomType: 'PRIVATE_ROOM', playlistId, maxPlayers: playersPerRoom, roundCount: rounds },
    });
    for (const guest of sessions.slice(1)) {
      const joined = await request('POST', '/api/v1/rooms/join', 200, {
        token: guest.accessToken, payload: { code: room.code },
      });
      if (joined.roomId !== room.roomId) throw new Error('Joined unexpected room');
    }
    await play(room.roomId, sessions, tags);
    finished.add(1);
    failure.add(false);
  } catch (error) {
    failure.add(true);
    console.error(`Room ${tags.room}: ${error.message}`);
  }
}
