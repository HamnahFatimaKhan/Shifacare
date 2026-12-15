# ShifaCare — AI Clinic Booking Assistant
Team: _TEAM NAME_ · Members: _NAMES_ · Live: _LIVE LINK_ · Video: _VIDEO LINK_

**Stack:** Next.js 14 (App Router, TypeScript) · Postgres (Supabase) via `pg` · OpenRouter (OpenAI-compatible) · Vercel.

## Features
Login/logout (signed httpOnly cookie, role-based) · patient chat assistant (English + Roman Urdu) with mandatory Confirm/Cancel · My appointments (auto-refresh) · reception dashboard (stats, filters, change history, Reset Demo Data) · chat history in DB · emergency + privacy guards · double-booking blocked by a Postgres partial unique index + transaction.

## How the AI is used
Backend code does all availability checks and writes. The LLM only rewrites the patient's message (EN / Roman Urdu) into plain English; a deterministic parser extracts intent/doctor/date/time (relative dates computed from `CLINIC_TODAY`). If the AI call fails the parser still works; if neither understands, a clear error is shown. Emergency and privacy rules run before any AI/booking logic.

## Setup
1. Create a Supabase project, copy the Postgres connection string.
2. `cp .env.example .env.local` and fill in `DATABASE_URL`, `SESSION_SECRET`, `OPENROUTER_API_KEY` (optional `OPENROUTER_MODEL`, `CLINIC_TODAY`).
3. `npm install && npm run seed` (creates tables, users, doctors, 3 seed appointments) then `npm run dev`.

## Deploy (Vercel)
Import the GitHub repo, add the same env vars in Project Settings → Environment Variables, deploy, and **turn off Deployment Protection**. Run `npm run seed` once locally against the same `DATABASE_URL`.

## Demo logins (password `Demo123!`)
reception@ · bilal@ · usama@ · rabia@ · hira@ `shifacare.example`

## Known limitations
No doctor accounts/screen · one booking per request · reset uses fixed 2026 seed dates · free LLM models are rate-limited.
