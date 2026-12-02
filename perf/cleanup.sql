\set ON_ERROR_STOP on
\if :{?run_id}
\else
  \set run_id ''
\endif

BEGIN;
CREATE TEMP TABLE qa_run (id text CHECK (id ~ '^[a-z0-9]{8}$')) ON COMMIT DROP;
INSERT INTO qa_run VALUES (:'run_id');

CREATE TEMP TABLE qa_users ON COMMIT DROP AS
SELECT u.id FROM qa_run r CROSS JOIN generate_series(1, 100) AS n
JOIN app_user u ON u.id = md5('meloo/qa-03/' || r.id || '/' || n)::uuid
  AND u.nickname = 'k6-' || r.id || '-' || lpad(n::text, 3, '0')
WHERE u.kind = 'GUEST' AND u.role = 'USER' AND u.email IS NULL AND u.merged_into_id IS NULL;

-- Include started-only matches, even if the analytics listener has not written them.
CREATE TEMP TABLE qa_started ON COMMIT DROP AS
SELECT e.serialized_event::jsonb AS payload FROM event_publication e
WHERE e.event_type = 'com.meloo.game.events.MatchStarted'
  AND e.serialized_event::jsonb -> 'playerIds' ?| ARRAY(SELECT id::text FROM qa_users);

CREATE TEMP TABLE qa_matches ON COMMIT DROP AS
SELECT DISTINCT mp.match_id AS id FROM match_player mp JOIN qa_users u ON u.id = mp.user_id
UNION
SELECT (payload ->> 'matchId')::uuid FROM qa_started
UNION
SELECT (e.props ->> 'matchId')::uuid
FROM analytics_event e
WHERE e.event_type = 'MATCH_STARTED'
  AND e.props -> 'players' ?| ARRAY(SELECT id::text FROM qa_users);

DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM qa_matches q JOIN match m USING (id)
    WHERE m.type <> 'PRIVATE_ROOM' OR m.ranked
  ) OR EXISTS (
    SELECT 1 FROM qa_started
    CROSS JOIN LATERAL jsonb_array_elements_text(payload -> 'playerIds') AS p(id)
    WHERE payload ->> 'type' <> 'PRIVATE_ROOM' OR (payload ->> 'ranked')::boolean
       OR NOT EXISTS (SELECT 1 FROM qa_users u WHERE u.id::text = p.id)
  ) OR EXISTS (
    SELECT 1 FROM match_player mp JOIN qa_matches q ON q.id = mp.match_id
    WHERE NOT EXISTS (SELECT 1 FROM qa_users u WHERE u.id = mp.user_id AND u.id = mp.owner_id)
  ) OR EXISTS (
    SELECT 1 FROM analytics_event e
    JOIN qa_matches q ON e.props ->> 'matchId' = q.id::text
    CROSS JOIN LATERAL jsonb_array_elements_text(e.props -> 'players') AS p(id)
    WHERE e.event_type IN ('MATCH_STARTED', 'MATCH_FINISHED')
      AND NOT EXISTS (SELECT 1 FROM qa_users u WHERE u.id::text = p.id)
  ) THEN
    RAISE EXCEPTION 'Mixed or non-private match detected. Cleanup rolled back.';
  END IF;
END $$;

DELETE FROM event_publication e USING qa_matches q
WHERE e.event_type IN ('com.meloo.game.events.MatchStarted', 'com.meloo.game.events.MatchFinished')
  AND e.serialized_event::jsonb ->> 'matchId' = q.id::text;
DELETE FROM analytics_event e USING qa_matches q
WHERE e.event_type IN ('MATCH_STARTED', 'MATCH_FINISHED') AND e.props ->> 'matchId' = q.id::text;
DELETE FROM analytics_event e USING qa_users u WHERE e.user_id = u.id;
DELETE FROM match m USING qa_matches q WHERE m.id = q.id; -- cascades history and round results
DELETE FROM user_achievement a USING qa_users u WHERE a.user_id = u.id;
DELETE FROM player_stats s USING qa_users u WHERE s.user_id = u.id;
DELETE FROM app_user a USING qa_users u WHERE a.id = u.id; -- cascades rotated tokens
COMMIT;
