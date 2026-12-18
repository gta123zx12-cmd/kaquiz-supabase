# Vercel Deployment Guide for KaQuiz

KaQuiz runs as a single Next.js app on Vercel with **Supabase Postgres + Supabase Realtime Broadcast**. There is no standalone Socket.IO server to deploy.

## Deploy

1. Push the repository to GitHub and import it in Vercel as a **New Project**.
2. Add the environment variables below in **Settings → Environment Variables**.
3. In **Settings → Functions**, set the function duration to **300 seconds** for AI generation.
4. Deploy or redeploy.

`npm run build` runs `prisma migrate deploy && next build`. Prisma CLI uses `DIRECT_URL` (session pooler, port 5432); the app runtime Prisma client uses `DATABASE_URL` (transaction pooler, port 6543).

## Environment variables

| Variable Name | Example / Notes |
|---|---|
| `DATABASE_URL` | `postgresql://postgres.<ref>:<password>@aws-0-<region>.pooler.supabase.com:6543/postgres?sslmode=require` — runtime connection through Supabase transaction pooler |
| `DIRECT_URL` | `postgresql://postgres.<ref>:<password>@aws-0-<region>.pooler.supabase.com:5432/postgres?sslmode=require` — Prisma migrations through session pooler; must point at the same database |
| `JWT_SECRET` | Long random string for app auth cookie signing (e.g. `openssl rand -base64 32`) |
| `ADMIN_EMAILS` | Comma-separated emails allowed to access `/admin`; accounts must already be registered |
| `UPLOADTHING_TOKEN` | UploadThing token |
| `NEXT_PUBLIC_SUPABASE_URL` | `https://<project-ref>.supabase.co` |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | `sb_publishable_...` — safe for browser and used for Realtime Broadcast; **do not** use a secret/service key here |
| `GEMINI_API_KEY` | Google Gemini key (`gemini-flash-lite-latest`) |
| `GEMINI_API_KEY2` | Optional second Gemini key |
| `GEMINI_BASE_URL` | Optional Gemini OpenAI-compatible endpoint override |
| `OPENCODE_API_KEY` | Optional OpenCode Go provider key |
| `OPENROUTER_API_KEY` | Optional OpenRouter free-model key |
| `NVIDIA_API_KEY` | Optional NVIDIA provider key |
| `GROQ_API_KEY` | Optional Groq provider key |
| `CEREBRAS_API_KEY` | Optional Cerebras provider key |
| `MISTRAL_API_KEY` | Optional Mistral provider key |
| `AI_PROVIDER_ORDER` | Optional comma-separated provider order, e.g. `gemini,gemini2,openrouter,nvidia` |
| `AI_GENERATION_BUDGET_MS` | Optional per-request AI budget in milliseconds (default `110000`) |

## Realtime

- Game clients subscribe to the public Broadcast channel `game:<pin>` using `@supabase/supabase-js` and the publishable key.
- API routes send `game:update` notifications through the Supabase Realtime REST broadcast endpoint after joins, answers, and host state changes.
- Broadcast payloads contain only a `reason` (`session`, `player_joined`, `answer`); REST API remains the source of truth.
- When Realtime is disconnected, the UI falls back to a slow 8-second poll and refreshes on reconnect/visibility changes.
- Tables in the exposed `public` schema have RLS enabled and default grants revoked from `anon`/`authenticated` in migration `20261218000000_enable_rls_lockdown`.
- Auth, AI, game, and admin endpoints use DB-backed fixed-window rate limiting (`rate_limits` table, migration `20261218020000_add_rate_limits`). If the store is unavailable the limiter logs and fails open so the game stays available.

## AI generation and the 300s function limit

A Vercel function that outlives its duration is killed, and the platform then answers with a plain-text 504 page the client cannot parse. Generation is split into rounds instead:

1. The browser asks `/api/ai/generate-questions` for up to 5 questions at a time.
2. The route works through the model chain until `AI_GENERATION_BUDGET_MS` (default 110s) runs out, then answers with the questions produced plus `complete: false` and `remaining: N`.
3. The browser immediately requests the remainder, sending back the questions it already has so the model does not repeat them, and merges the answers into one list.
4. The loop repeats (up to 30 rounds / 9 minutes) until the requested count is complete.

The default provider order is `opencode` → `gemini` → `gemini2` → `openrouter` → `nvidia` → `groq` → `cerebras` → `mistral` and can be overridden with `AI_PROVIDER_ORDER`. Gemini is pinned to `gemini-flash-lite-latest`; other providers are discovered live from `/v1/models` and ranked. Providers without an API key are skipped, and a failed model is benched for three minutes.

## Migration failure: P1002 / advisory lock timeout

`npm run build` runs `prisma migrate deploy` before `next build`. A failure at `SELECT pg_advisory_lock(72707369)` means PostgreSQL was reached but Prisma could not acquire its migration lock within 10 seconds. This is not a Next.js compilation failure, and increasing Vercel Function Max Duration does not change this timeout.

1. In Supabase, open the project's **Connect** dialog and copy the **session pooler** connection string (port 5432, IPv4-compatible) for `DIRECT_URL`. Keep the transaction pooler URL (port 6543) for `DATABASE_URL`. Do not paste credentials into logs or source files.
2. In Vercel **Settings → Environment Variables**, set `DIRECT_URL` for the affected environment.
3. Check for another Vercel deployment, CI migration, or local Prisma migration using the same database. Let it finish, or cancel an obsolete job, before redeploying. Migrations must not run concurrently against the same database.
4. If the lock remains after all migration jobs have stopped, inspect `pg_locks` and `pg_stat_activity` in the Supabase SQL editor (read-only). `granted = true` identifies a holder; `false` identifies a waiter. Verify the owning process before terminating any session.

Do not disable Prisma advisory locking, drop `_prisma_migrations`, reset the database, or ignore migration failures to force a build through.

### Troubleshooting

- **Game updates do not arrive in real time?** Check `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` in Vercel, confirm the browser can reach `wss://<project-ref>.supabase.co/realtime/v1/websocket`, and check that the Realtime REST broadcast returns `202`. The UI still refreshes through the 8-second fallback poll while disconnected.
- **Database errors?** Confirm `DATABASE_URL` uses the transaction pooler with `sslmode=require` and `DIRECT_URL` targets the same project/database through the session pooler.
- **Auth or RLS surprises?** App tables are server-only through Prisma; the Supabase publishable key should not be able to read or write them via the Data API.
