# ShifaCare — AI Clinic Booking Assistant
Members: _NAMES_ · Live: _LIVE LINK_  (https://shifacare-nxre-og3wy1yj5-weathered-minds.vercel.app/)

**Stack:** Next.js 14 (App Router, TypeScript) · Postgres (Supabase) via `pg` · OpenRouter (OpenAI-compatible) · Vercel.

## Features
Login/logout (signed httpOnly cookie, role-based) · patient chat assistant (English + Roman Urdu) with mandatory Confirm/Cancel · My appointments (auto-refresh) · reception dashboard (stats, filters, change history, Reset Demo Data) · chat history in DB · emergency + privacy guards · double-booking blocked by a Postgres partial unique index + transaction.

## How the AI is used
Backend code does all availability checks and writes. The LLM only rewrites the patient's message (EN / Roman Urdu) into plain English; a deterministic parser extracts intent/doctor/date/time (relative dates computed from `CLINIC_TODAY`). If the AI call fails the parser still works; if neither understands, a clear error is shown. Emergency and privacy rules run before any AI/booking logic.

## Setup (local)
1. Create a Supabase project. Open **SQL Editor**, paste the contents of `db/setup.sql`, click **Run** (creates tables, 5 users, 3 doctors, 3 appointments).
2. `cp .env.example .env.local` and fill in `DATABASE_URL`, `SESSION_SECRET` (and optionally `OPENROUTER_API_KEY`).
3. `npm install && npm run dev` → open http://localhost:3000 and open **http://localhost:3000/api/health** — it must say `"ok": true`.

(`npm run seed` is an alternative to step 1 if you prefer the command line.)

## Deploy (Vercel)
1. Push the project to GitHub, import it in Vercel.
2. Settings → Environment Variables: add `DATABASE_URL` (use the Supabase **Transaction pooler** string, port 6543 — Vercel cannot use the direct IPv6 host), `SESSION_SECRET`, `CLINIC_TODAY`, and optionally `OPENROUTER_API_KEY`.
3. Deploy, then turn **off** Deployment Protection (Settings → Deployment Protection) so judges can open the link.
4. Visit `https://YOUR-SITE/api/health`. If `"ok": true`, login will work.

## Troubleshooting
| Symptom | Cause / fix |
|---|---|
| Login says "could not reach the database" | Wrong/missing `DATABASE_URL`. Use the pooler string; redeploy after changing env vars. `/api/health` shows the exact error. |
| `/api/health` says tables missing | Run `db/setup.sql` in the Supabase SQL editor. |
| Invalid email or password | Password is `Demo123!` (capital D, exclamation mark). |
| Everything works locally but not on Vercel | Env vars were not added in Vercel, or you did not redeploy afterwards. |

## Demo logins (password `Demo123!`)
reception@ · bilal@ · usama@ · rabia@ · hira@ `shifacare.example`

## Known limitations
No doctor accounts/screen · one booking per request · reset uses fixed 2026 seed dates · free LLM models are rate-limited.
