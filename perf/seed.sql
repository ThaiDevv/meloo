\set ON_ERROR_STOP on
\if :{?run_id}
\else
  \set run_id ''
\endif

BEGIN;
CREATE TEMP TABLE qa_run (id text CHECK (id ~ '^[a-z0-9]{8}$')) ON COMMIT DROP;
INSERT INTO qa_run VALUES (:'run_id');

CREATE TEMP TABLE qa_players AS
SELECT n, md5('meloo/qa-03/' || id || '/' || n)::uuid AS user_id,
       'k6-' || id || '-' || lpad(n::text, 3, '0') AS nickname,
       encode(sha256(convert_to(gen_random_uuid()::text || gen_random_uuid()::text, 'UTF8')), 'hex')
           AS raw_token
FROM qa_run CROSS JOIN generate_series(1, 100) AS n;

-- Collisions abort the transaction. Never overwrite an existing identity or session.
INSERT INTO app_user (id, kind, nickname, profile_completed)
SELECT user_id, 'GUEST', nickname, true FROM qa_players;

INSERT INTO refresh_token (id, user_id, family_id, token_hash, expires_at)
SELECT gen_random_uuid(), user_id, gen_random_uuid(),
       encode(sha256(convert_to(raw_token, 'UTF8')), 'hex'), now() + interval '1 hour'
FROM qa_players;
COMMIT;

-- Redirect psql -qAt output to a private file. The values are one-use refresh cookies.
SELECT json_agg(json_build_object('userId', user_id, 'nickname', nickname, 'refreshToken', raw_token)
                ORDER BY n)
FROM qa_players;
