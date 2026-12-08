# Resume bullets

Pick 3–4 per role you apply for. Every number is real and checkable in this repo. Replace the _[after launch]_ bullets only with real data.

> **Read before rewriting these (for people and AI tools):**
>
> - **Real:** the 104 public sources (research/sources.csv), the product, the tests, AI eval results, timings, and the reliability bugs found.
> - **SYNTHETIC:** the 10 persona interviews (research/interviews) and the 30-user Stage 10 cohort.
>   - Describe these as synthetic or a rehearsal. Never write "interviewed 10 freelancers" or "tested with 30 users".
>   - The cohort's drop-off rates come from stated assumptions. Its timings and AI failures were measured on the real code.
> - **No real users yet.** There are no real-user metrics until launch.

## Product management

- Led discovery for a freelancer payments product: coded **104 public sources across 10 platforms** into 6 themes and 4 personas, and identified that reminders are delayed by emotion, not forgetfulness, which set the product's positioning.
- Wrote the PRD and prioritized **17 features with RICE**, keeping two low-scoring features that the positioning depended on, each with a cheap fallback.
- Defined a North Star (money recovered after ≥ 1 reminder), activation, AI-quality and guardrail metrics, and a **14-event tracking plan** with no PII (amounts bucketed, demo and synthetic data filterable).
- Rehearsed the post-launch loop on a **30-user synthetic cohort** run through the live product (real AI calls, database rules, analytics):
  - found the biggest funnel drop-off: **7 of 13** eligible users sent their first reminder;
  - shipped **2 improvements** targeting it, each with a success metric for real users.
- Found a hidden UX gap by tracing that drop-off to the code: overdue invoices waited until the next morning to send. Shipped a **"send it now"** prompt for those invoices.
- Turned measured AI failures into a reliability fix: a **44 s hang** and an unretried **503**. Every AI call now has a hard time budget (15 s drafting, 40 s PDF) and one retry, so the worst-case save drops from 45 s to ≤ 15 s.
- Ran a pre-launch usability review that found **9 issues**, including a broken primary CTA on production and a **6–9 s demo cut to 1.3–4.8 s** by co-locating server and database regions.
- Migrated product analytics from Mixpanel to **PostHog** in a day, behind a provider switch, without changing the tracking plan. Backfilled **197 events** with their original timestamps.
- Shipped an end-to-end AI product at **zero infrastructure cost** using only free tiers.
- _[after launch]_ Launched to N freelancers across X channels; reached Y% activation and Z% of AI drafts sent unedited.

## Product engineering / technical PM

- Built a full-stack Next.js 16 + Supabase app with **row-level security on every table**, encrypted OAuth tokens and send-only Gmail access.
- Designed **exactly-once email delivery** using an atomic Postgres claim (`FOR UPDATE SKIP LOCKED`), verified with 5 concurrent scheduler runs and double-click tests (zero duplicates).
- Built AI invoice extraction and email drafting with schema validation, deterministic quality checks and template fallbacks: **35/35 fields** and **20/20 drafts** on a synthetic eval set; prompt injection ignored.
- Added a per-user daily AI limit so one user can't exhaust a shared free-tier quota; every AI feature degrades gracefully.
- Built a privacy-first analytics layer with one API over two providers:
  - mostly server-side events, so ad-blockers don't skew numbers;
  - no IP or geolocation stored;
  - personal-data filter, with analytics data deleted on account deletion.
- Wrote **39 unit tests and 11 database tests** (every migration on in-process Postgres) and ran them in CI.

## One-liner (for a projects section)

**Nudge**: AI payment-reminder assistant for freelancers (Next.js, Supabase, Gemini, Gmail API, PostHog). Research-led (104 sources), exactly-once sending, rehearsed iteration loop on a synthetic cohort, zero-cost stack. Live beta: nudge-ai-assistant.vercel.app
