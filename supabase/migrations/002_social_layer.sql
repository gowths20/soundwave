-- 002: switch from hosted-audio platform to social layer over Last.fm.
--
-- WARNING: this DROPS tracks, listen_history and likes (all uploaded-track data).
-- Back up first if you need anything in them:  pg_dump --schema=soundwave ...
-- Run once in the Supabase SQL editor, after 001_initial.sql.

BEGIN;
SET search_path TO soundwave;

-- ── 1. Remove hosted-audio tables and the old public RPC helpers ──────────────
DROP TABLE IF EXISTS listen_history CASCADE;
DROP TABLE IF EXISTS likes CASCADE;
DROP TABLE IF EXISTS tracks CASCADE;

-- These were created directly in the dashboard (not in 001). Safe if absent.
DROP FUNCTION IF EXISTS public.get_tracks;
DROP FUNCTION IF EXISTS public.get_track;
DROP FUNCTION IF EXISTS public.create_track;
DROP FUNCTION IF EXISTS public.record_play;

-- ── 2. Users: tie to Supabase auth, drop artist flag ──────────────────────────
ALTER TABLE users DROP COLUMN IF EXISTS is_artist;
ALTER TABLE users ALTER COLUMN id DROP DEFAULT;
-- NOT VALID: existing rows (created before this change) are not checked.
ALTER TABLE users
  ADD CONSTRAINT users_id_auth_fk FOREIGN KEY (id) REFERENCES auth.users(id) ON DELETE CASCADE NOT VALID;

-- ── 3. New tables ────────────────────────────────────────────────────────────
CREATE TABLE music_connections (
  id                  UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id             UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  provider            TEXT NOT NULL CHECK (provider IN ('lastfm', 'apple_music')),
  external_username   TEXT NOT NULL,
  connected_at        TIMESTAMPTZ NOT NULL DEFAULT now(),
  last_synced_at      TIMESTAMPTZ,
  last_loved_sync_at  TIMESTAMPTZ,
  last_error          TEXT,
  active              BOOLEAN NOT NULL DEFAULT true,
  UNIQUE (user_id, provider)
);
CREATE INDEX idx_conn_active_synced ON music_connections (active, last_synced_at);

CREATE TABLE plays (
  id         UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id    UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  source     TEXT NOT NULL,
  title      TEXT NOT NULL,
  artist     TEXT NOT NULL,
  album      TEXT,
  cover_url  TEXT,
  url        TEXT,
  played_at  TIMESTAMPTZ NOT NULL,
  UNIQUE (user_id, played_at, title, artist)
);
CREATE INDEX idx_plays_user_time ON plays (user_id, played_at DESC);

CREATE TABLE loved_tracks (
  user_id    UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  title      TEXT NOT NULL,
  artist     TEXT NOT NULL,
  cover_url  TEXT,
  url        TEXT,
  loved_at   TIMESTAMPTZ,
  PRIMARY KEY (user_id, title, artist)
);

CREATE TABLE listening_state (
  user_id         UUID PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  is_now_playing  BOOLEAN NOT NULL DEFAULT false,
  title           TEXT,
  artist          TEXT,
  album           TEXT,
  cover_url       TEXT,
  url             TEXT,
  source          TEXT,
  updated_at      TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE track_tags (
  artist      TEXT NOT NULL,
  title       TEXT NOT NULL,
  tags        TEXT[] NOT NULL DEFAULT '{}',
  fetched_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (artist, title)
);

CREATE INDEX IF NOT EXISTS idx_friend_following ON friendships (following_id);
CREATE INDEX IF NOT EXISTS idx_cf_friend ON close_friends (friend_id);

-- ── 4. Lock down direct client access ────────────────────────────────────────
-- The mobile app only talks to the API. The API connects as the table owner
-- (via Prisma), which bypasses RLS. So: RLS on, no policies, no grants for
-- anon/authenticated = nothing readable with the public anon key.
DROP POLICY IF EXISTS privacy_own ON user_privacy;
DROP POLICY IF EXISTS cf_own ON close_friends;

ALTER TABLE users             ENABLE ROW LEVEL SECURITY;
ALTER TABLE friendships       ENABLE ROW LEVEL SECURITY;
ALTER TABLE close_friends     ENABLE ROW LEVEL SECURITY;
ALTER TABLE user_privacy      ENABLE ROW LEVEL SECURITY;
ALTER TABLE user_mood         ENABLE ROW LEVEL SECURITY;
ALTER TABLE music_connections ENABLE ROW LEVEL SECURITY;
ALTER TABLE plays             ENABLE ROW LEVEL SECURITY;
ALTER TABLE loved_tracks      ENABLE ROW LEVEL SECURITY;
ALTER TABLE listening_state   ENABLE ROW LEVEL SECURITY;
ALTER TABLE track_tags        ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON ALL TABLES IN SCHEMA soundwave FROM anon, authenticated;
ALTER DEFAULT PRIVILEGES IN SCHEMA soundwave REVOKE ALL ON TABLES FROM anon, authenticated;

-- get_viewer_tier from 001 is no longer used (tiers are computed in the API,
-- see backend/src/lib/privacy.ts). Kept for ad-hoc SQL inspection.

COMMIT;
