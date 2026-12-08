# Iteration log

Each entry: what the data showed, what shipped, and how to check it worked.

---

## Iteration 1 – 2026-12-07 · SYNTHETIC rehearsal

> **SYNTHETIC.** No real users yet (Mixpanel activation pending, launch not started). This iteration ran the Stage 10 loop on a **synthetic cohort of 30 test freelancers**. Read it in two parts:
>
> - **Drop-offs are assumptions.** Who signs up, onboards and sends comes from the probabilities in [`scripts/cohort/model.mjs`](../scripts/cohort/model.mjs), each one anchored to the personas and the Stage 8 usability walkthrough. The funnel shape is therefore a hypothesis to test, not a finding.
> - **Everything else is measured.** The cohort ran through the real code: zod schemas, services, row-level security, real Gemini drafting and PDF extraction, database triggers. Timings, AI failures, data quality and code-path gaps are real.
>
> When real users arrive, run `npm run report:funnel` (real users only) and replace the conclusions below.

### Setup

|               |                                                                                                                                                                                             |
| ------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Cohort        | 30 accounts: 12 × P1 Maya, 11 × P2 Arjun, 7 × P3 Sam ([`scripts/cohort/seed.mjs`](../scripts/cohort/seed.mjs), seed `20261207`)                                                             |
| Marking       | `profiles.is_synthetic = true` (migration 0006) and every analytics event/profile tagged `is_synthetic`. **Not** demo data: it shows in reports and can be filtered out with one condition. |
| Safety        | Client addresses on the reserved `.test` domain, no Gmail connected (review mode, manual sending only), daily digest skips synthetic accounts. Nothing was emailed.                         |
| Day simulated | Day 0: sign up → onboarding → invoice (typed or PDF) → review / rewrite / edit → "I sent it" on invoices already overdue. Later days: `npm run cohort:advance`.                             |
| Data          | [`docs/cohort/funnel-day0.md`](cohort/funnel-day0.md) (report), [`docs/cohort/run-day0.json`](cohort/run-day0.json) (per-user outcomes and timings)                                         |

### What the funnel showed (assumption-driven)

| Step                          | Users |                                    Conversion |
| ----------------------------- | ----: | --------------------------------------------: |
| Signed up                     |    30 |                                             – |
| Finished onboarding           |    25 |                                83% of signups |
| Added an invoice (activation) |    20 |                              80% of onboarded |
| **Sent the first reminder**   | **7** | **54% of the 13 who had one they could send** |
| Marked an invoice paid        |     0 |                             too early (day 0) |

- **Biggest drop-off: sending the first reminder.** 6 of 13 eligible users had an overdue invoice with a ready draft and didn't send it. By persona: P2 Arjun 5/7, P1 Maya 2/5, P3 Sam 0/1.
- Activation within 24 h: 67% of signups (target ≥ 40%).
- AI quality: 96% of 84 drafts AI-written. Sent reminders unedited: 86% (target ≥ 50%), but only 7 were sent.

### What was measured (real)

| Area                                         | Result                                                                                                                                                                                                                                |
| -------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Save an invoice (drafts written + scheduled) | 28 saves: median **2.3 s**, p90 3.0 s, **max 44.9 s**                                                                                                                                                                                 |
| AI drafting                                  | 32 calls, 31 succeeded, median 1.6 s. **1 call hung for 44 s** ("fetch failed") even though the fetch timeout is 15 s. That save fell back to templates after 45 s.                                                                   |
| PDF extraction                               | 10 calls, 9 succeeded, median 3.0 s (wall clock). 0 fields needed typing after a successful read. **1 failed on a Gemini 503 "high demand"**, which wasn't retried (only timeouts were), so the user was told to type it in.          |
| Prompt injection fixture                     | Read correctly once (hidden instructions ignored); the other attempt was the 503 above.                                                                                                                                               |
| Code-path gap                                | For an invoice already overdue when added, the first reminder is still scheduled for the next 9 a.m., and **Approve & send** only appears after the hourly job moves it to "waiting". The page said just "3 reminders are scheduled". |

### Decisions: two improvements

**1. "Send it now" for overdue invoices (targets the biggest drop-off).**
In the model, hesitancy causes the drop, but the code made it worse: nothing told an overdue invoice's owner they could act today, and Gmail users couldn't send until the next morning.

- `src/lib/reminders/send-now.js`: `sendNowCandidate()` returns the first open reminder of an overdue, unpaid invoice that hasn't been chased yet (6 unit tests).
- Invoice page: a status note, e.g. _"This invoice is 10 days overdue and no reminder has gone out yet. Your friendly reminder is ready below. You don't have to wait for its scheduled time…"_ It names the next action (Approve & send with Gmail, Copy → "I sent it" without), and promises nothing else goes out without your OK.
- That reminder is labelled "Ready now · otherwise <scheduled time>", and **Approve & send** is available on it straight away. The server already allowed this: `claim_reminder_for_send` claims scheduled rows, and the exactly-once guarantees are unchanged.
- Verified in the browser on a fresh demo invoice (10 days overdue): the note and "Ready now" label appear. On an invoice whose first reminder was already sent, they don't.

**2. AI calls get a hard time budget and one retry when busy (fixes the measured failures).**

- `src/lib/llm/retry.js`: `withDeadline()` puts a wall-clock limit on each attempt, which also covers a connection that hangs before the fetch timeout applies. `retryDelayMs()` gives transient failures (timeout, network error, 429, 5xx) one more try, after 1 s when the provider says it's busy (4 unit tests).
- `generateJson` runs every attempt inside a total budget: **15 s for drafting** (the user is waiting on Save; templates take over after it) and **40 s for PDF reading** (then "type it in").
- Effect on the two failures above: the 44 s hang would now end at ≤ 15 s with templates, and the 503 gets a second attempt 1 s later.
- Live check after the change: a real draft call returned from Gemini in 2.8 s.

### How to check it worked (with real users)

| Improvement       | Metric                                                                                                                       | Where                                                                                                     |
| ----------------- | ---------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------- |
| Send it now       | Share of activated users with an overdue invoice who send the first reminder within 24 h (rehearsal baseline 54%, SYNTHETIC) | `npm run report:funnel` · Mixpanel funnel `invoice_added → reminder_sent` filtered `is_synthetic = false` |
| AI budget + retry | Max save time; `llm_calls` failures by error; share of drafts that are templates                                             | `report:funnel` "AI calls"; Supabase `llm_calls`                                                          |

### Limits of this rehearsal

- The drop-offs are what the model says; a real cohort may drop somewhere else entirely (e.g. at Google sign-in or the unverified-app screen, which a script can't reach).
- Sign-up is simulated (admin-created accounts, no Google consent screen), and nobody connected Gmail.
- No payments yet: `cohort:advance` plays later days as reminders fall due.
- Script fidelity bug found afterwards: two of the persona edits only changed a draft when it matched a pattern, so 3 drafts were edited instead of 5. Fixed in `model.mjs` for future runs; today's numbers are left as recorded.
- Analytics wasn't configured on the day, so the events weren't sent anywhere. On 2026-12-08 the project moved to PostHog, and `npm run cohort:backfill` rebuilds the cohort's events from the database with their original timestamps (tagged `is_synthetic` and `backfilled`), so they match this run exactly.
