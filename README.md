# Nudge

AI payment-reminder assistant for freelancers. Nudge **does not create invoices**. It handles what happens _after_ you send one: it drafts friendly → follow-up → final-notice reminders, schedules them, and sends them from your Gmail (or lets you copy them), with you approving each one.

**Live:** https://nudge-ai-assistant.vercel.app · try it without signing up via **Try with a sample invoice** (DEMO DATA, nothing is emailed).

> Built research-first: 104 public sources across 10 platforms + 10 AI-simulated (SYNTHETIC) persona interviews → PRD → product. See [`/research`](research) and [`/docs`](docs).

## What it does

| #   | Feature                                                                                                      |
| --- | ------------------------------------------------------------------------------------------------------------ |
| F1  | Sign in with Google; onboarding captures tone, approval mode and a baseline (how late clients pay today)     |
| F4  | Add an invoice by uploading the PDF (AI extraction, low-confidence fields highlighted) or typing it in       |
| F5  | Three reminders drafted by AI in your tone, with deterministic quality checks and a template fallback        |
| F6  | Review, edit or rewrite each draft; **Approve & send** through Gmail, or Copy / Open in mail app / I sent it |
| F7  | Mark paid → every pending reminder is cancelled (enforced by a database trigger) → "Did Nudge help?"         |
| F8  | Dashboard: outstanding, overdue, recovered after ≥1 reminder, average days late vs your baseline             |
| F9  | Feedback (1–5 + text) from any page                                                                          |
| F10 | One-click demo with a sample invoice (anonymous user, `is_demo=true`, excluded from stats and analytics)     |
| —   | Hourly sender (exactly-once), daily digest of reminders awaiting approval, delete-my-account                 |

## Stack (all free tiers)

| Concern             | Choice                                                                            |
| ------------------- | --------------------------------------------------------------------------------- |
| App                 | Next.js 16 (App Router, **JavaScript**, Cache Components), Tailwind v4, shadcn/ui |
| Data / auth / files | Supabase (Postgres + RLS, Google OAuth, anonymous demo users, private Storage)    |
| LLM                 | Gemini Flash-Lite (default) / Groq (fallback) behind `src/lib/llm`                |
| Email               | Gmail API (`gmail.send` only) for reminders · Brevo for the daily digest          |
| Scheduler           | GitHub Actions hourly → `POST /api/cron/process-reminders`                        |
| Analytics           | PostHog (Mixpanel ready behind the same API): first-party proxy + server capture  |
| Hosting             | Vercel Hobby                                                                      |

## Project structure

```
.github/workflows/      CI (lint, format, unit + DB tests, build) + hourly reminder cron
docs/                   PRD, RICE, tracking plan, wireframes, copy deck, AI eval, usability review,
                        launch plan + posts, case study, resume bullets, interview prep, progress log
research/               sources.csv, codebook, theme analysis, personas, interviews (SYNTHETIC), synthesis
scripts/
  ai-eval/              extraction + drafting eval against SYNTHETIC invoice fixtures
  checks/               live checks against the real project (throwaway users only)
  cohort/               SYNTHETIC test cohort: behaviour model, seed, advance, cleanup
  report/               funnel report from the database
  lib/app-loader.mjs    lets plain Node scripts import app modules
supabase/
  migrations/           schema, RLS, SQL functions (atomic claim, digest), storage policies, grants
  tests/                PGlite tests: RLS, grants, exactly-once claims, digest
src/
  app/
    (marketing)/        landing, privacy, terms (static)
    (app)/              signed-in area: dashboard, onboarding, invoices, settings
    auth/ · demo/       OAuth callback, sign-out, anonymous demo
    api/                cron sender, Gmail OAuth
  components/
    ui/                 shadcn/ui primitives (generated – don't hand-edit)
    <feature>/          feature components
  lib/                  env (zod), validation, supabase clients, llm, email (MIME), crypto, analytics, reminders
  server/               server-only: auth (DAL), queries, services (sender, digest, gmail, account), server actions
  proxy.js              session refresh + route gating (Next 16 "proxy", formerly middleware)
```

**Conventions**

- `src/server/**` and server-side `src/lib/**` import `server-only`, so secrets can't leak into client bundles.
- All input is validated with **zod** at the boundary (server actions / route handlers).
- Database access goes through the user-scoped Supabase client (**RLS enforced**). The service-role client is used only by the cron sender, OAuth callbacks, AI-quality fields and account deletion, always filtered by the verified user id.
- Reminder sending is **exactly-once**: an atomic claim moves rows `scheduled → sending` (`FOR UPDATE SKIP LOCKED`), every later write is guarded by `status = 'sending'`, and a send with an unknown outcome is marked `failed`, never retried.
- Analytics never carries PII: ids, enums, counts and bucketed amounts only, enforced by a filter in `src/lib/analytics/shared.js`.

## Local setup

```bash
npm install
cp .env.example .env.local        # fill in values: docs/setup-checklist.md
npm run dev                       # http://localhost:3000
```

Apply the database schema: Supabase → SQL Editor → run each file in `supabase/migrations/` in filename order. Then follow [`docs/setup-checklist.md`](docs/setup-checklist.md) (Google OAuth, anonymous sign-ins, secrets, Vercel, GitHub Actions secrets).

## Scripts

| Script                            | What it does                                                 |
| --------------------------------- | ------------------------------------------------------------ |
| `npm run dev` / `build` / `start` | Next.js                                                      |
| `npm run lint`                    | ESLint (next/core-web-vitals + prettier)                     |
| `npm run format` / `format:check` | Prettier                                                     |
| `npm test`                        | Unit tests (`node --test`)                                   |
| `npm run test:db`                 | Every migration on in-process Postgres (PGlite): RLS, claims |
| `npm run ai:eval`                 | Extraction + drafting eval → `docs/ai-eval.md`               |
| `npm run check:delete-account`    | Live delete-account check with a throwaway anonymous user    |
| `npm run cohort:seed`             | 30 SYNTHETIC test users through the real flows (`--reset`)   |
| `npm run cohort:advance`          | A later day for the cohort: due reminders sent, some paid    |
| `npm run cohort:cleanup`          | Delete every synthetic account and its data                  |
| `npm run report:funnel`           | Activation funnel from the DB (real users; `--synthetic`)    |
| `npm run research:build`          | Rebuild `research/sources.csv` + theme stats                 |

## Privacy and honesty

- Plain-language [privacy](https://nudge-ai-assistant.vercel.app/privacy) and [terms](https://nudge-ai-assistant.vercel.app/terms) pages, including that free-tier Gemini may use submitted content.
- Gmail refresh tokens are AES-256-GCM encrypted; Nudge requests `gmail.send` only.
- Every quote in `research/sources.csv` is verbatim from a public page, with URL and date. No usernames are stored.
- Interview transcripts and the usability review are **SYNTHETIC** (AI personas), labelled as such everywhere.
- Demo data is labelled **DEMO DATA** and excluded from stats and analytics (`is_demo=true`).
- The Stage 10 test cohort is **SYNTHETIC**: flagged `is_synthetic`, tagged in analytics, never emailed, and removable with `npm run cohort:cleanup`. See [`docs/iteration-log.md`](docs/iteration-log.md).
