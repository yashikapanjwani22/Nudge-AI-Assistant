# Nudge

AI payment-reminder assistant for freelancers. Nudge **does not create invoices**. It handles what happens _after_ you send one: it drafts friendly → firm → final reminders, schedules them, and sends them from your Gmail (or lets you copy them), with you approving each one.

> Built research-first: 104 public sources across 10 platforms + 10 AI-simulated (synthetic) persona interviews → PRD → product. See [`/research`](research) and [`/docs`](docs).

## Stack (all free tiers)

| Concern             | Choice                                                                            |
| ------------------- | --------------------------------------------------------------------------------- |
| App                 | Next.js 16 (App Router, **JavaScript**, Cache Components), Tailwind v4, shadcn/ui |
| Data / auth / files | Supabase (Postgres + RLS, Google OAuth, private Storage)                          |
| LLM                 | Gemini Flash (default) / Groq (fallback) behind `src/lib/llm`                     |
| Email               | Gmail API (`gmail.send`) for reminders · Brevo for the daily digest               |
| Scheduler           | GitHub Actions hourly → `POST /api/cron/process-reminders`                        |
| Analytics           | Mixpanel (client + server)                                                        |
| Hosting             | Vercel Hobby                                                                      |

## Project structure

```
.github/workflows/      CI (lint, format, build) + hourly reminder cron
docs/                   PRD, RICE, tracking plan, wireframes, copy deck, progress log
research/               sources.csv, codebook, theme analysis, personas, interviews (SYNTHETIC), synthesis
  scripts/              build-sources.mjs – single source of truth for the dataset + theme stats
supabase/migrations/    schema, RLS, SQL functions (atomic claim, digest), storage policies
src/
  app/                  routes (App Router)
    (app)/              authenticated area: dashboard, onboarding, invoices, settings
    auth/               OAuth callback, sign-out
    api/                route handlers (cron, gmail OAuth, …)
  components/
    ui/                 shadcn/ui primitives (generated – don't hand-edit)
    <feature>/          feature components
  lib/                  infrastructure: env (zod), supabase clients, llm, gmail, crypto, analytics
  server/               server-only domain logic: auth (DAL), services, server actions
  proxy.js              session refresh + route gating (Next 16 "proxy", formerly middleware)
```

**Conventions**

- `src/server/**` and most of `src/lib/**` import `server-only`, so secrets can't leak into client bundles.
- All input is validated with **zod** at the boundary (server actions / route handlers).
- Database access goes through the user-scoped Supabase client (**RLS enforced**). The service-role client (`lib/supabase/admin.js`) is used only by cron, OAuth callbacks and account deletion.
- Reminder sending is **exactly-once**: `claim_due_reminders()` moves rows `scheduled → sending` with `FOR UPDATE SKIP LOCKED`. A row stuck in `sending` is marked `failed`, never retried.

## Local setup

```bash
npm install
cp .env.example .env.local        # fill in values (see docs/setup-checklist.md)
npm run dev                       # http://localhost:3000
```

Apply the database schema (pick one):

- **Dashboard:** Supabase → SQL Editor → paste each file in `supabase/migrations/` in filename order → Run.
- **CLI:** `npx supabase login && npx supabase link --project-ref <ref> && npx supabase db push`

## Scripts

| Script                            | What it does                                 |
| --------------------------------- | -------------------------------------------- |
| `npm run dev` / `build` / `start` | Next.js                                      |
| `npm run lint`                    | ESLint (next/core-web-vitals + prettier)     |
| `npm run format` / `format:check` | Prettier                                     |
| `npm run research:build`          | Rebuild `research/sources.csv` + theme stats |

## Research honesty

- Every quote in `research/sources.csv` is verbatim from a public page, with URL and date. No usernames are stored.
- Interview transcripts are **SYNTHETIC – AI personas grounded in public sources**, and every answer cites source IDs.
- Demo data is labelled **DEMO DATA** and excluded from analytics (`is_demo=true`).
