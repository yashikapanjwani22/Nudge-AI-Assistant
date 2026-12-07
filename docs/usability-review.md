# Usability review (Stage 8) – SYNTHETIC

> **SYNTHETIC.** No real users took part. This is a structured walkthrough of the real app (local and the deployed URL), run by the AI through the eyes of the research personas ([`research/personas.md`](../research/personas.md)). The issues and timings come from what actually happened on screen and from measured requests. The persona reactions are simulated, so treat them as hypotheses to check with real users after launch (Stage 10).

**Date:** 2026-12-06 · **Build:** Stage 8 working tree · **Goal from the brief:** a new user goes from landing page to first scheduled reminder in **under 3 minutes** on the deployed URL.

## Method

- **Tasks:**
  1. Understand what Nudge does from the landing page.
  2. Try the sample.
  3. Sign up and onboard.
  4. Add a real invoice.
  5. Review and adjust a reminder.
  6. Mark it paid.
  7. Send feedback.
  8. Delete the account.
- **Personas:**
  - **P1 Maya** (relationship-protecting creative; worried about sounding needy).
  - **P2 Arjun** (busy contractor; wants speed and a paper trail).
  - **P3 Sam** (new freelancer; needs reassurance).
- **Settings:** desktop and a 375 px mobile viewport.
- **Timings:** `curl` against production for server time. User think/typing time is an estimate and labelled as such.

## Findings and fixes

| #   | Severity     | Where          | What happened                                                                                                                                                                                                      | Fix (this stage)                                                                                                                                                                     |
| --- | ------------ | -------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| 1   | **Critical** | Landing → demo | "Try with a sample invoice" sent everyone to `/login?error=demo_unavailable` on production: anonymous sign-ins were off in Supabase, and the setup checklist never said to turn them on. The primary CTA was dead. | The user enabled anonymous sign-ins; the step is now in `docs/setup-checklist.md`. Re-tested on production: the demo lands on the sample invoice.                                    |
| 2   | High         | Every page     | The demo took **6.3–8.8 s** on production. Vercel functions ran in Washington (`iad1`), the database is in Tokyo (`ap-northeast-1`), and a request makes about a dozen database round trips.                       | `vercel.json` pins functions to `hnd1` (Tokyo, free on Hobby). Re-measured after deploying (2026-12-07): **1.3–4.8 s** (the slow end is a cold start; warm about 1.3 s).             |
| 3   | High         | Login          | The "Terms" and "Privacy Policy" links on the sign-in card were 404s. P3 Sam: _"If there's no privacy page, I'm not connecting my Gmail."_                                                                         | Plain-language `/privacy` and `/terms` pages, linked from the landing footer too.                                                                                                    |
| 4   | Medium       | Invoice page   | Rewrite / Edit / Approve were hidden inside a collapsed "show email" toggle. During testing it took two attempts to find **Rewrite**. P1 Maya wants to read every email before it goes out.                        | The next reminder due opens automatically; collapsed drafts that are still editable say **review or edit**.                                                                          |
| 5   | Medium       | Mobile header  | At 375 px the header overflowed: "Add invoice" and "Sign out" were pushed off-screen.                                                                                                                              | On small screens Feedback, Add invoice and Sign out become icons (with screen-reader labels); spacing tightened.                                                                     |
| 6   | Medium       | Dashboard      | With invoices in two currencies the dashboard showed two identical-looking rows of cards with no label. P2 Arjun couldn't tell which "Outstanding" was rupees.                                                     | Each row is labelled with its currency when there's more than one.                                                                                                                   |
| 7   | Medium       | Privacy / data | No way to delete an account or the data, and every demo visit left an anonymous user with sample data forever.                                                                                                     | **Delete my account** in Settings (typed confirmation). The hourly job deletes anonymous demo accounts older than 7 days, and checks with Supabase that each one is anonymous first. |
| 8   | Low          | App            | No way to tell the builder something was wrong; errors and missing pages showed framework defaults.                                                                                                                | **Feedback** button (1–5 + text, page recorded); styled 404 and an in-app error screen with "Try again".                                                                             |
| 9   | Low          | Landing        | The first landing page was a single hero. P2 Arjun: _"Does it read my email? Does it send without me?"_ wasn't answered before sign-in.                                                                            | Full landing: example sequence, how it works, proof points, FAQ (inbox access, approval, cost), footer. Two copy claims corrected during review ("five fields", per-step tones).     |

Not changed (noted for Stage 10):

- The landing page always shows "Sign in", even when you're signed in. It's prerendered, and the page you see after signing in is the dashboard anyway.
- The demo → "Sign in with Google" path starts a fresh account rather than keeping the demo invoice. That's intended (DEMO DATA stays out of real accounts), but worth watching in the funnel.

## Time to first scheduled reminder

| Step                                            | Time            | Source                                                                    |
| ----------------------------------------------- | --------------- | ------------------------------------------------------------------------- |
| Landing page load                               | 0.7 s           | measured (`curl`, production)                                             |
| **Demo path:** click → sample invoice           | 6.5 s           | measured: POST `/demo` 4.0 s + invoice page 2.5 s (before the region fix) |
| Read landing, click Sign in, Google consent     | ~25 s           | estimate                                                                  |
| Onboarding (3 short steps, defaults pre-filled) | ~40 s           | estimate                                                                  |
| Add invoice: type 6 fields                      | ~60 s           | estimate (PDF upload instead: ~10 s + extraction)                         |
| Save: 3 AI drafts written and scheduled         | ~2–8 s          | measured: Gemini drafting 1.6 s; whole save ~8 s locally                  |
| **Total, sign-up path**                         | **≈ 2–2.5 min** | estimate, within the 3-minute goal                                        |

The demo path shows a scheduled sequence in under 10 seconds. The sign-up path's typing and consent time is estimated, not measured with a real person, so it needs checking with real users and the Mixpanel funnel (`sign_up_completed → invoice_added → reminder_draft_generated`) once events flow.

## Verified after the fixes

- Lint, format and build pass; unit tests cover the feedback and delete-confirmation schemas.
- Feedback submitted in the browser: stored with rating 4 and page `/settings` (test row deleted afterwards).
- `npm run check:delete-account` against the real project: a throwaway anonymous user's auth record, profile, client, invoice, reminder, feedback and two stored files were all deleted.
- Mobile (375 px): header fits; currency rows labelled; the next reminder opens with its edit controls.
- Test demo accounts created while measuring were deleted.
