# Soundwave 🎵

> See what your friends are listening to, in whatever app they use, with privacy you set once.

Soundwave **does not host or play music**. People keep listening in Spotify, Apple Music, YouTube Music,
JioSaavn or anything else that scrobbles to Last.fm. Soundwave reads that listening and adds the social
layer: friends, a silent close-friends list, per-category privacy, and a mood signal.

**Stack:** React Native (Expo SDK 54) · Node.js + Express + Prisma · Supabase (Postgres + Auth) · Last.fm API

## How it fits together

```
Mobile app ──HTTPS──▶ API (Express) ──▶ Supabase Postgres (soundwave schema)
                         │
                         └──▶ Last.fm API  (recent tracks, loved tracks, tags)

Worker (every 5 min) ──▶ syncs everyone's Last.fm, recomputes moods, prunes old plays
```

- **Polling on read.** When you open the feed or a profile, the API refreshes Last.fm for those people if
  their data is older than 60 s. Only people being looked at get polled often.
- **Background worker** keeps history and mood fresh for everyone else (`npm run worker`), or call
  `/internal/cron` from a scheduler if you can't run a worker.
- **Privacy is enforced in one place:** `backend/src/lib/privacyRules.ts` (pure rules, unit-tested) and
  `backend/src/services/presence.ts` (applies them). The API connects as the table owner, so Postgres
  row-level security does *not* protect API reads. RLS is on only to block direct access with the anon key.
- **No realtime channel.** The feed refreshes every 30 s while open. Last.fm itself lags by seconds to a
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

### 2. Last.fm API account
Create one at https://www.last.fm/api/account/create. Any callback URL is fine (we send our own).
Read the API terms, especially around storage and commercial use, before launch.

### 3. Backend
```bash
cd backend
cp .env.example .env   # fill in Supabase, Last.fm, PUBLIC_API_URL
npm install            # runs prisma generate
npm run dev            # API on :3000
npm run worker:dev     # background sync (separate terminal)
npm test               # privacy, Last.fm parsing and mood tests
```
On Railway, run two services from this folder: `npm start` (web) and `npm run worker` (worker).

### 4. Mobile
```bash
cd mobile
cp .env.example .env
npx expo install --fix   # syncs the lockfile with the updated dependencies
npx expo start
```
`PUBLIC_API_URL` must be reachable from the phone's browser (Last.fm redirects there after login).
For local testing use a tunnel such as `ngrok http 3000`.

## API

| Method | Path | |
|---|---|---|
| GET | `/api/me` | profile, privacy, connections, onboarding state |
| POST | `/api/me/profile` | create / update profile |
| GET | `/api/me/plays` | your own recent plays |
| DELETE | `/api/me` | delete account and all data |
| GET | `/api/connect/lastfm/url?redirect=` | Last.fm approval URL |
| GET | `/api/connect/lastfm/callback/:packed` | Last.fm → app redirect (public) |
| POST | `/api/connect/lastfm` | `{ token }` → link account, first sync |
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
- Apple Music (MusicKit native module). Apple Music users can use a Last.fm scrobbler meanwhile.
- Push notifications (settings screen is a placeholder).
- Avatars upload.
- "Preview my profile as a friend / close friend".
