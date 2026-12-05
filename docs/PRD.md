# Nudge – Product Requirements Document

|                  |                                                                        |
| ---------------- | ---------------------------------------------------------------------- |
| **Status**       | v1.0 MVP – approved for build (Stage 2)                                |
| **Owner**        | Product (you)                                                          |
| **Last updated** | 2026-12-06                                                             |
| **Research**     | [/research](../research) – 104 public sources, 10 SYNTHETIC interviews |

## 1. Problem

Freelancers get paid late often, and chasing payment costs them time, money and peace of mind. The research shows the **first reminder is delayed by feelings** (guilt, seeming needy, protecting a client relationship you value), and follow-up is **ad hoc**: no sequence, manual tracking, the same emails rewritten each time. People who have the leverage solve this upstream with deposits. Many freelancers can't, because the client is ongoing, the terms are imposed, or they are early in their career.

## 2. Evidence (summary; full detail in [/research/theme-analysis.md](../research/theme-analysis.md))

| Theme                                                                                          | Sources   | Evidence |
| ---------------------------------------------------------------------------------------------- | --------- | -------- |
| Money late, missing or written off                                                             | 25        | High     |
| Time spent chasing                                                                             | 18        | High     |
| Emotional cost of asking                                                                       | 15        | High     |
| Prevention (upfront payment) as the main substitute                                            | 21        | High     |
| Escalation unclear                                                                             | 13        | Medium   |
| Ad-hoc / no system                                                                             | 9         | Medium   |
| Client ghosting                                                                                | 6         | Medium   |
| Survey context: 54% have had a payment delayed, 18% have waited 3+ months, 49% stressed (IPSE) | S085–S088 | Survey   |

**Limits:** Reddit, X and the review sites could not be fetched (developer-heavy sample). The interviews are synthetic. See §10.

## 3. Personas

- **P1 Maya:** relationship-protecting solo creative _(primary)_
- **P2 Arjun:** busy contractor with net-terms clients _(primary)_
- **P3 Sam:** overwhelmed new freelancer _(secondary)_
- **P4 Helen:** prepaid veteran _(anti-persona; do not target)_
  Details: [/research/personas.md](../research/personas.md)

## 4. Goals and non-goals

**Goals**

1. Get the first reminder out on time, without the user having to write it.
2. Reduce average days late against the user's own baseline.
3. Keep the user in control of what reaches their clients.
4. Take a new user from landing page to first scheduled reminder in **under 3 minutes**.

**Non-goals (MVP)**

- Creating or sending invoices, or processing payments (Nudge never touches money).
- Debt collection or legal escalation.
- Reading client replies (needs `gmail.readonly`; considered for "Next").
- Teams, agencies, mobile app, paid plans.

## 5. Positioning

> **Nudge writes and schedules the payment reminders you've been putting off: friendly, then firm, never awkward.** It works with any invoice and sends from your own Gmail, and you approve every email.
> _For the clients you can't ask for a deposit._

## 6. User stories and acceptance criteria

| ID  | Story                                                                        | Acceptance criteria                                                                                                                                                                                                                                                                                                                                                          |
| --- | ---------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| F1  | As a freelancer, I sign in with Google.                                      | Supabase Google OAuth. A profile row is created on first sign-in. `sign_up_completed` fires once per user.                                                                                                                                                                                                                                                                   |
| F2  | As a new user, I set up my defaults in 3 short screens.                      | Screens: (1) name, business, timezone (auto-detected); (2) default tone (Friendly/Balanced/Firm) and approval mode; (3) baseline: invoices/month, average days late, current invoicing tool. Can't finish without the required fields. `onboarding_completed` fires with the baseline properties. Redirects to the dashboard with the "Try with sample invoice" CTA visible. |
| F3  | As a user, I can optionally connect Gmail so reminders send from my address. | OAuth with **`gmail.send` scope only**. The refresh token is stored AES-256-GCM encrypted, with the key in env. Disconnect removes the token. Without Gmail, **manual mode** offers Copy, Open in mail app (mailto:), and "I sent it".                                                                                                                                       |
| F4a | As a user, I upload an invoice PDF and Nudge pre-fills the details.          | Max 5 MB, `application/pdf`, stored in a private bucket at `invoices/{user_id}/{uuid}.pdf`. The LLM returns strict JSON with per-field confidence, validated with zod. Low-confidence fields are highlighted. Instructions inside the PDF are ignored (prompt-injection-safe). The user must confirm before saving.                                                          |
| F4b | As a user, I add an invoice manually.                                        | Fields: client name, client email, invoice number, amount, currency, issue date, due date, payment instructions (optional). zod-validated on client and server.                                                                                                                                                                                                              |
| F5  | As a user, I get a reminder sequence with drafts generated for me.           | Default steps: **[optional] heads-up −3d (off by default)**, Step 1 on the due date (friendly), Step 2 at +7d (firm), Step 3 at +14d (final notice). Offsets are editable. Drafts are generated once at creation and cached. Edit freely. Regenerate with a tone slider.                                                                                                     |
| F6  | As a user, I choose between auto-send and review-before-send.                | Default is **Review**. Auto-send requires Gmail to be connected. In Review mode, due reminders become `pending_approval` and appear in the app and the daily digest.                                                                                                                                                                                                         |
| F7  | As a user, I mark an invoice paid.                                           | Pending reminders are cancelled, `paid_at` is recorded, and a "Did Nudge help?" Yes/No prompt is shown. No reminder is ever sent for a paid invoice (guardrail).                                                                                                                                                                                                             |
| F8  | As a user, I see where my money stands.                                      | Cards: total outstanding, overdue, recovered after ≥1 reminder, average days late vs baseline. Invoice list with status chips and next reminder date.                                                                                                                                                                                                                        |
| F9  | As a user, I can send feedback.                                              | 1–5 rating plus text, stored with the page.                                                                                                                                                                                                                                                                                                                                  |
| F10 | As a visitor, I can try Nudge with a sample invoice.                         | One click creates a **DEMO DATA** invoice with a pre-written sequence. Demo users are flagged `is_demo=true` and excluded from production analytics.                                                                                                                                                                                                                         |

### Draft-writing rules (research-driven)

- Under 120 words. Always include the invoice number, amount, due date and payment instructions in the body (S034, S084).
- Assume good faith in Steps 0–1 ("in case it slipped through"), because many late invoices are buried, not refused (S078).
- Never apologise for asking. Never sound needy (S040, S059).
- Step 2: ask for a **specific payment date**. Step 3: final notice. It may say work will pause, **only if the user enables it**.
- **No legal threats or late fees** unless enabled in settings (S038, S104).
- Output JSON `{subject, body}`.

## 7. Scope

| MVP (this build)                            | Next                                                                                                                       | Later                                                           |
| ------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------- |
| F1–F10, daily digest, cron sender, Mixpanel | Reading Gmail replies to auto-pause reminders · CC a second contact on Step 3 · "payment run day" per client · .ics export | Payment links · WhatsApp reminders · teams · mobile · paid plan |

## 8. Metrics

| Metric                                                | Definition                                                                                                                              |
| ----------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------- |
| **North Star**                                        | Money recovered after ≥1 Nudge reminder, per week (sum of `amount_usd` for invoices marked paid where `reminders_sent_before_paid ≥ 1`) |
| Activation                                            | % of signups who have `invoice_added` **and** `reminder_draft_generated` within 24h of `sign_up_completed`                              |
| Outcome                                               | Average `days_late` after Nudge vs onboarding `baseline_days_late`                                                                      |
| AI quality                                            | % of reminders sent unedited; average `edit_distance_pct`                                                                               |
| Retention                                             | % of activated users with another `invoice_added` in weeks 2–4                                                                          |
| Guardrails                                            | Failed sends (<2%); reminders on paid invoices (= 0); feedback rating (≥4.0)                                                            |
| Full event spec: [tracking-plan.md](tracking-plan.md) |

## 9. Risks and mitigations

| Risk                                  | Mitigation                                                                                                                                                                                                                       |
| ------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Deliverability / spam**             | Send from the user's own Gmail (not a shared domain). Plain-text bodies. Max one reminder per invoice per day.                                                                                                                   |
| **Gmail verification limits**         | OAuth app stays in "Testing" mode (≤100 hand-added users). Manual mode works for everyone else. Documented in the launch plan.                                                                                                   |
| **LLM errors / hallucinated amounts** | Extraction is always confirmed by the user, with low-confidence fields highlighted. Drafts get invoice facts injected and are validated: a draft that doesn't contain the invoice number and amount is rejected and regenerated. |
| **Prompt injection via PDF**          | The PDF is treated as data. The system prompt forbids following instructions in it. Output is schema-validated. No tools are exposed to the model.                                                                               |
| **Privacy**                           | RLS on every table. Encrypted refresh token. No PII in analytics (amounts bucketed). Delete-account removes all rows and files.                                                                                                  |
| **Free-tier quotas**                  | Drafts are cached at creation. Retry with backoff on 429. Groq fallback.                                                                                                                                                         |
| **Double-sends**                      | An atomic status transition (`scheduled → sending`), a row claim in a SQL function, and an idempotency guard.                                                                                                                    |
| **Synthetic research limits**         | Interviews only recombine public evidence. Launch metrics (§8) are the real validation. Unvalidated assumptions are listed in the synthesis §6.                                                                                  |

## 10. Launch plan (summary)

Remote-only: r/freelance, r/graphic_design, r/copywriting, r/Upwork (within each community's self-promotion rules), Indie Hackers, Product Hunt, LinkedIn, X. Goal: 50 users. Detail: [launch-plan.md](launch-plan.md).

## 11. Open questions

1. Does review-before-send stay the preferred mode after a user's first 3 sent reminders?
2. Is the pre-due heads-up wanted (opt-in rate)?
3. Do invoicing-tool users (FreshBooks/Wave/Zoho) activate at the same rate as PDF or template users?
4. Should Step 3 include a CC to a second client contact (S013)?
