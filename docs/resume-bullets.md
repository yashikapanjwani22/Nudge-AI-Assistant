# Resume bullets

Pick 3–4 per role you apply for. Every number is real and checkable in this repo. Replace the _[after launch]_ bullets only with real data.

## Product management

- Led discovery for a freelancer payments product: coded **104 public sources across 10 platforms** into 6 themes and 4 personas, and identified that reminders are delayed by emotion, not forgetfulness, which set the product's positioning.
- Wrote the PRD and prioritized **17 features with RICE**, keeping two low-scoring features that the positioning depended on, each with a cheap fallback.
- Defined a North Star (money recovered after ≥ 1 reminder), activation, AI-quality and guardrail metrics, and a **13-event tracking plan** with no PII (amounts bucketed, demo data excluded).
- Ran a pre-launch usability review that found **9 issues**, including a broken primary CTA on production and a **6–9 s demo cut to 1.3–4.8 s** by co-locating server and database regions.
- Shipped an end-to-end AI product at **zero infrastructure cost** using only free tiers.
- _[after launch]_ Launched to N freelancers across X channels; reached Y% activation and Z% of AI drafts sent unedited.

## Product engineering / technical PM

- Built a full-stack Next.js 16 + Supabase app with **row-level security on every table**, encrypted OAuth tokens and send-only Gmail access.
- Designed **exactly-once email delivery** using an atomic Postgres claim (`FOR UPDATE SKIP LOCKED`), verified with 5 concurrent scheduler runs and double-click tests (zero duplicates).
- Built AI invoice extraction and email drafting with schema validation, deterministic quality checks and template fallbacks: **35/35 fields** and **20/20 drafts** on a synthetic eval set; prompt injection ignored.
- Added a per-user daily AI limit so one user can't exhaust a shared free-tier quota; every AI feature degrades gracefully.
- Wrote **30 unit tests and 10 database tests** (every migration on in-process Postgres) and ran them in CI.

## One-liner (for a projects section)

**Nudge**: AI payment-reminder assistant for freelancers (Next.js, Supabase, Gemini, Gmail API). Research-led (104 sources), exactly-once sending, zero-cost stack. Live beta: nudge-ai-assistant.vercel.app
