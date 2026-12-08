# Case study: Nudge

**Role:** product manager and builder (solo, with an AI coding assistant) · **Timeline:** December 2026 · **Status:** live beta, pre-launch metrics only
**Live:** https://nudge-ai-assistant.vercel.app · **Code and docs:** this repository

> Results marked _[after launch]_ are placeholders. Fill them from real data; don't estimate them. Section 8 is a SYNTHETIC rehearsal, labelled as such.

## 1. The problem

Freelancers are routinely paid late. Survey context in the research: 54% have had a payment delayed and 18% have waited 3+ months (IPSE, sources S085–S086). The question was not _whether_ this hurts but _where a product can help_.

## 2. Research

- **104 verbatim public sources** across 10 platforms, coded into a codebook and theme analysis ([`/research`](../research)).
- **4 personas**, including one anti-persona, and **10 SYNTHETIC interviews**: AI personas grounded in the sources. They were used to stress-test ideas, never as new evidence.
- **Limits, stated up front:** Reddit, X and review sites couldn't be fetched, so the sample skews to developers (Hacker News = 47%).

**Key insights**

1. **The first reminder is delayed by feelings, not forgetfulness.** People hold back to avoid seeming needy or upsetting a client they like (high evidence: S040, S044, S059, S077, S080).
2. **Chasing has no system:** no sequence, manual tracking, the same emails rewritten (S022, S026, S067).
3. **People with leverage solve it upstream with deposits.** That was the single most common response (21 sources), which narrowed the market to clients you _can't_ ask for a deposit.
4. **Trust in tools that touch money is fragile** (S096–S099).

## 3. Decisions (and what each traded off)

| Decision                                                             | Evidence                                    | Trade-off accepted                                                       |
| -------------------------------------------------------------------- | ------------------------------------------- | ------------------------------------------------------------------------ |
| Work on top of **any invoice** (PDF or typed), not replace invoicing | People already have tools (TOOLS_IN_USE)    | AI extraction has to be reliable, and the user must confirm it           |
| **Approve before send** by default                                   | Relationship protection (insight 1)         | Less automation; auto-send is opt-in                                     |
| **Never handle money**                                               | Insight 4                                   | No payment links; Nudge can't confirm payment itself (user marks paid)   |
| **Send from the user's own Gmail**, plus a manual mode               | Deliverability; Gmail trust unknown         | Sensitive OAuth scope (unverified-app screen, 100-user cap until review) |
| Friendly → follow-up → final notice, one tone you choose             | "I don't know what comes next" (escalation) | No legal escalation (out of scope)                                       |
| A no-signup **DEMO** with sample data                                | Activation goal: under 3 minutes            | Anonymous users to clean up (automated after 7 days)                     |

Prioritization: RICE across 17 candidate features ([prioritization.md](prioritization.md)). Two low-scoring features (PDF upload, Gmail send) stayed in because the positioning depends on them, each with a cheap fallback.

## 4. What was built

- **Stack:** Next.js 16 (JavaScript), Supabase, Gemini, Gmail API, Brevo, GitHub Actions, Vercel. **Zero cost** on free tiers.
- **Core flow:** add invoice → three AI drafts in your tone → review, rewrite or edit → approve and send, or send manually → mark paid (a database trigger cancels everything pending) → "Did Nudge help?"
- **Reliability:** exactly-once sending with an atomic Postgres claim; unknown outcomes are failed, never retried.
- **Privacy:** row-level security on every table, encrypted Gmail token, send-only scope, no PII in analytics, one-click account deletion.

## 5. Quality evidence (pre-launch, measured)

| Area                              | Result                                                                                                                                                     |
| --------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------- |
| AI extraction                     | **35/35 fields** correct on 5 SYNTHETIC invoice PDFs (USD, INR with GST, multi-line and more); none wrong-but-confident                                    |
| Prompt injection                  | Hidden instructions in a PDF (change the amount and email) **ignored**                                                                                     |
| AI drafts                         | **20/20** passed every deterministic check; median 2.5 s for a 4-step sequence                                                                             |
| Exactly-once                      | 5 concurrent cron runs → no duplicate claims; double-clicking Approve → one email; 2 concurrent digest runs → 1 email                                      |
| Tests                             | 30 unit tests; 10 database tests that run every migration on in-process Postgres                                                                           |
| Usability (SYNTHETIC walkthrough) | 9 issues found and fixed, including a **broken demo button** on production and a **6–9 s demo** caused by a server/database region mismatch, now 1.3–4.8 s |

## 6. Results _[after launch]_

| Metric                                     | Target              | Actual           |
| ------------------------------------------ | ------------------- | ---------------- |
| Signups (first 14 days)                    | 50                  | _[after launch]_ |
| Activation (invoice + drafts within 24 h)  | ≥ 40%               | _[after launch]_ |
| Reminders sent unedited                    | ≥ 50%               | _[after launch]_ |
| Avg days late vs onboarding baseline       | lower               | _[after launch]_ |
| North Star: $ recovered after ≥ 1 reminder | first non-zero week | _[after launch]_ |

## 7. What I learned

- **Research changed the product, not just the pitch.** "Never touch money" and "approve by default" came straight from the evidence. The deposit finding also cut the target market, which made the positioning sharper.
- **Testing on production finds what local testing can't:** a missing auth setting and a region mismatch were both invisible on localhost.
- **Design AI features for failure:** every AI step has a non-AI path (templates, typing it in, manual sending), plus a per-user limit so one person can't use up the shared free quota.
- **Honesty is a feature:** synthetic research and the usability walkthrough are labelled as such, and demo data is excluded from every metric.

## 8. Post-launch loop: rehearsed on a SYNTHETIC cohort

Before real users, I ran the full Stage 10 loop on **30 SYNTHETIC test freelancers** (12 Maya, 11 Arjun, 7 Sam) driven through the real code: real AI calls, database rules and analytics, tagged `is_synthetic` so they can be filtered. Details in [iteration-log.md](iteration-log.md).

- **Funnel (assumption-driven):** 30 signed up → 25 onboarded → 20 added an invoice → 7 of 13 eligible sent their first reminder. The biggest drop was **sending the first reminder**.
- **Measured, real:** median save 2.3 s, but one AI call **hung for 44 s** despite a 15 s timeout, and a Gemini **503** failed a PDF read because only timeouts were retried. Reading the code also showed that an overdue invoice's first reminder waited for the next morning, and Approve & send stayed hidden until then.
- **Shipped:**
  1. A "send it now" prompt for overdue invoices that haven't been chased.
  2. A hard time budget on every AI call (15 s drafting, 40 s PDF) with one retry when the model is busy.
  - Both have unit tests and were checked live.

**What this does and doesn't show:** it proves the loop and found real reliability bugs and a real UX gap. It doesn't show how real freelancers behave, because the drop-offs come from my stated assumptions. The same report (`npm run report:funnel`) runs on real users after launch, and the results table above stays _[after launch]_ until then.
