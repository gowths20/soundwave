-- 003: allow ListenBrainz as a music source (default; Last.fm now needs a paid key).
ALTER TABLE soundwave.music_connections DROP CONSTRAINT IF EXISTS music_connections_provider_check;
ALTER TABLE soundwave.music_connections
  ADD CONSTRAINT music_connections_provider_check CHECK (provider IN ('listenbrainz', 'lastfm', 'apple_music'));
