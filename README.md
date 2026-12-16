# Soundwave 🎵

> See what your friends are listening to, in whatever app they use, with privacy you set once.

Soundwave **does not host or play music**. People keep listening in Spotify, Apple Music, YouTube Music,
JioSaavn or anything else that sends listens to ListenBrainz. Soundwave reads that listening and adds the social
layer: friends, a silent close-friends list, per-category privacy, and a mood signal.

**Stack:** React Native (Expo SDK 54) · Node.js + Express + Prisma · Supabase (Postgres + Auth) · ListenBrainz API (+ MusicBrainz tags)

## How it fits together

```
Mobile app ──HTTPS──▶ API (Express) ──▶ Supabase Postgres (soundwave schema)
                         │
                         ├──▶ ListenBrainz API (listens, playing now, loved)
                         └──▶ MusicBrainz API  (tags for mood, 1 req/s)

Background pass (worker or daily Vercel cron) ──▶ syncs everyone, recomputes moods, prunes old plays
```

- **Polling on read.** When you open the feed or a profile, the API refreshes ListenBrainz for those people if
  their data is older than 60 s. Only people being looked at get polled often.
- **Background worker** keeps history and mood fresh for everyone else (`npm run worker`), or call
  `/internal/cron` from a scheduler if you can't run a worker.
- **Privacy is enforced in one place:** `backend/src/lib/privacyRules.ts` (pure rules, unit-tested) and
  `backend/src/services/presence.ts` (applies them). The API connects as the table owner, so Postgres
  row-level security does *not* protect API reads. RLS is on only to block direct access with the anon key.
- **No realtime channel.** The feed refreshes every 30 s while open. Listen services lag by seconds to a
  minute, and this way nothing private travels over an unauthenticated channel.

### Privacy tiers

| Tier | Who |
|---|---|
| Close friend | On the owner's close friends list **and** mutual follow (max 50, silent) |
| Friend | Mutual follow |
| Follower | Follows the owner, not followed back |
| Public | Anyone else signed in |

Each of *now playing, loved songs, listening history, mood, last active* has its own setting:
Everyone / Friends / Close Friends / Nobody.

## Setup

### 1. Database
Run in the Supabase SQL editor, in order:
1. `supabase/migrations/001_initial.sql` (skip if already applied)
2. `supabase/migrations/002_social_layer.sql` — **drops the old tracks/likes/listen_history tables**

### 2. Music source
ListenBrainz needs no API key. Each user makes a free account at https://listenbrainz.org,
connects Spotify there (or uses a scrobbler app for other players), and pastes their user token
into Soundwave once. The token is checked and not stored.

Last.fm support is still in the code but off: since 1 Dec 2026 Last.fm API keys need a paid
Last.fm Pro subscription. Set `LASTFM_API_KEY` and `LASTFM_SHARED_SECRET` to turn it back on.

### 3. Backend
```bash
cd backend
cp .env.example .env   # fill in Supabase settings
npm install            # runs prisma generate
npm run dev            # API on :3000
npm run worker:dev     # background sync (separate terminal)
npm test               # privacy, source parsing and mood tests
```
On Railway, run two services from this folder: `npm start` (web) and `npm run worker` (worker).

### 4. Mobile
```bash
cd mobile
cp .env.example .env
npx expo install --fix   # syncs the lockfile with the updated dependencies
npx expo start
```

## API

| Method | Path | |
|---|---|---|
| GET | `/api/me` | profile, privacy, connections, onboarding state |
| POST | `/api/me/profile` | create / update profile |
| GET | `/api/me/plays` | your own recent plays |
| DELETE | `/api/me` | delete account and all data |
| GET | `/api/connect/lastfm/url?redirect=` | Last.fm approval URL |
| GET | `/api/connect/lastfm/callback/:packed` | Last.fm → app redirect (public) |
| POST | `/api/connect/listenbrainz` | `{ token }` → verify ListenBrainz account, first sync |
| POST | `/api/connect/lastfm` | `{ token }` → link Last.fm (needs Pro key) |
| DELETE | `/api/connect/:provider` | disconnect and delete that data |
| GET | `/api/feed` | people you follow, privacy-filtered |
| GET | `/api/profile/:username` | presence + relationship |
| GET | `/api/profile/:username/history` | 403 unless allowed |
| GET | `/api/profile/:username/loved` | 403 unless allowed |
| GET | `/api/social/search?q=` | find people |
| POST / DELETE | `/api/social/follow/:userId` | follow / unfollow |
| GET | `/api/social/mutuals` | candidates for close friends |
| GET / POST / DELETE | `/api/close-friends[/:userId]` | manage your list |
| GET / PUT | `/api/privacy` | your settings |
| POST | `/internal/cron` | background pass (`Authorization: Bearer $CRON_SECRET`) |

## Not done yet
- Apple Music (MusicKit native module). Apple Music users can use a ListenBrainz scrobbler meanwhile.
- Push notifications (settings screen is a placeholder).
- Avatars upload.
- "Preview my profile as a friend / close friend".
