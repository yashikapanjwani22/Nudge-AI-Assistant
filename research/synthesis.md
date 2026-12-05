# Research synthesis (R6)

**Inputs:** 104 verbatim public sources from 10 platforms ([sources.csv](sources.csv), [theme-analysis.md](theme-analysis.md)), 4 personas, and 10 **synthetic** persona interviews ([interviews/](interviews)).
**Honesty note:** the synthetic interviews only re-combine the public evidence. They add no new evidence, so the evidence strength below always comes from the public sources.

## 1. Affinity clusters

| Cluster                                 | Codes                                     | What it says                                                                                                                                                                          |
| --------------------------------------- | ----------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **A. "The money is late and it hurts"** | CASHFLOW, LONG_TERMS, WRITE_OFF           | Late payment is common (survey context: 54% delayed, 18% waited 3+ months: S085, S086). Losses range from inconvenient to hardship (S102).                                            |
| **B. "Chasing is a recurring chore"**   | CHASE_TIME, NO_SYSTEM                     | Manual, repeated, ad-hoc follow-ups for weeks or months (S026, S067). Personal lists and calendars (S079, S081).                                                                      |
| **C. "Asking for money feels bad"**     | EMOTIONAL_COST, RELATIONSHIP              | Guilt, stress, "needy". Politeness delays the first reminder (S040, S044, S059, S077, S080).                                                                                          |
| **D. "I don't know what comes next"**   | ESCALATION, GHOSTED                       | People ask forums for a sequence (S022) and jump from soft emails to collections or court (S028, S064).                                                                               |
| **E. "Fix it upstream"**                | PREVENTION, DROP_CLIENT, NOT_A_PROBLEM    | Experienced freelancers avoid the problem with deposits, retainers and dropping late payers (21 sources).                                                                             |
| **F. "Tools help a bit"**               | TOOLS_IN_USE, TOOL_GAP, AUTOMATION_WANTED | Automatic reminders are valued (S029, S100), but clients ignore payment links (S034), automation doesn't guarantee payment (S101), and payment-holding tools erode trust (S096–S099). |

## 2. Top insights

| #   | Insight                                                                                                                                                                                                                                 | Evidence                                                   | Sources                            |
| --- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------- | ---------------------------------- |
| I1  | Late payment is widespread and recurring, not a one-off.                                                                                                                                                                                | **High**                                                   | S039, S050, S085–S094              |
| I2  | **The first reminder is delayed by feelings, not forgetfulness.** Freelancers hold back to avoid seeming needy or upsetting liked clients. When a clean reminder finally goes out, it often works fast.                                 | **High** (emotion) / Low (reminder works)                  | S040, S044, S059, S077, S078, S080 |
| I3  | Chasing is unstructured: no sequence, manual tracking, rewriting the same emails.                                                                                                                                                       | Medium                                                     | S019, S022, S026, S067, S079, S082 |
| I4  | **Experienced freelancers with leverage solve this upstream (prepayment), so they are not the market.** The pain concentrates in people without leverage: newer freelancers, ongoing relationships, and big clients with imposed terms. | **High** (prevention exists) / Medium (who lacks leverage) | S002, S007, S032, S048, S049, S060 |
| I5  | Deliberate non-payers (ghosting, stalling) need escalation, not politeness. Reminders can't fix them.                                                                                                                                   | Medium                                                     | S009, S025, S028, S053, S057       |
| I6  | Clients' AP processes (payment runs, PDFs to ap@ inboxes) drive lateness, and payment links get ignored.                                                                                                                                | Medium-Low                                                 | S034, S084, S018                   |
| I7  | Willingness to pay is weak for software and strong only for human help (accountant, collections).                                                                                                                                       | Low-Medium                                                 | S020, S028, S072                   |
| I8  | Competing reminder tools exist and usually need Stripe or an invoicing-tool integration.                                                                                                                                                | Low                                                        | S042, S043, S095                   |

## 3. Jobs to be done

- **JTBD-1 (P1):** _When_ an invoice to a client I value passes its due date, _I want to_ send a reminder that is clear but warm without agonising over the wording, _so I can_ get paid without damaging the relationship or feeling needy.
- **JTBD-2 (P2):** _When_ I have several invoices open on net terms, _I want_ follow-ups to happen on a schedule with no effort from me, _so I can_ stop spending admin time chasing and keep cash flow predictable.
- **JTBD-3 (P3):** _When_ my first invoice goes unpaid, _I want to_ know exactly what to send and when, _so I can_ look professional and actually get paid.

## 4. How might we…

1. HMW make the **first reminder** feel effortless and emotionally safe?
2. HMW give freelancers a **professional escalation ladder** without legal threats?
3. HMW work **on top of whatever invoicing they already use** (any PDF) instead of replacing it?
4. HMW keep the freelancer in control (**review before send**) while still saving time?
5. HMW show at a glance **who needs a nudge today**?

## 5. What surprised us

- **Prevention dominates the conversation.** "Just take a deposit" was the single most common response (21 sources), more common than reminders. That narrows the target market.
- **The strongest signals for payment were for humans, not software:** accountants and a collections agency taking a 35% commission (S020, S028).
- **Trust in tools that touch money is fragile** (Wave payment holds: S096–S099). That supports Nudge **never handling funds**.
- **Some reminders work right away** once they're actually sent (S078). The bottleneck is sending them.

## 6. Assumptions still unvalidated, and how launch tests them

| Assumption                                                                    | Why unvalidated                                             | Launch test                                                                                          |
| ----------------------------------------------------------------------------- | ----------------------------------------------------------- | ---------------------------------------------------------------------------------------------------- |
| Designers and writers (P1) feel this pain as much as developers               | Reddit and X were inaccessible, and HN is 47% of the sample | Signup `current_invoice_tool` + an occupation question in onboarding. Segment activation by persona. |
| Freelancers will trust AI-drafted emails to clients                           | No source evidence either way                               | AI quality metric: % sent unedited, edit_distance_pct                                                |
| Review-before-send is the right default                                       | Inferred from RELATIONSHIP and EMOTIONAL_COST               | Share of users who switch to auto-send after 2 weeks                                                 |
| Freelancers whose invoicing tool already has reminders will still adopt Nudge | Review-site data could not be fetched                       | `current_invoice_tool` × activation and retention                                                    |
| Nudge reduces days late versus baseline                                       | No outcome data                                             | Outcome metric: avg days late after Nudge vs onboarding baseline                                     |
| People will connect Gmail (sensitive scope)                                   | No evidence                                                 | `gmail_connected` rate. Manual mode as the fallback.                                                 |

## 7. Decision: **BUILD, with adjustments**

The core hypothesis holds: the pain is in **getting paid, not creating invoices** (I1, I2, I3), and writing reminders that are firm but not awkward is a real, high-evidence emotional barrier (I2). Two parts of the hypothesis are **adjusted**:

1. **Target persona narrowed.** The audience is not "any solo freelancer with 2–10 clients". It is **freelancers without leverage to demand upfront payment**: early-career freelancers, ongoing client relationships, and clients with imposed net terms (P1, P2, P3). Experienced retainer-based freelancers (P4) are explicitly out. _Landing copy will say: "for the clients you can't ask for a deposit."_
2. **Product changes (recorded in the PRD):**
   - **Add an optional pre-due "heads-up" step (default −3 days, off by default)**, supported by S077 and S081 and interview 02.
   - **Review-before-send stays the default.** Manual mode (copy / mailto) is first-class, not a fallback (I2, interview 07).
   - **Step 3 is a "final notice" that may say work will pause**, but never threatens legal action or late fees unless the user enables it (I5, S038, S104).
   - **Reminders restate invoice number, amount, due date and payment instructions in the body**, and do not rely on payment links (I6, S034).
   - **Nudge never touches money** (S096–S099).
   - **Daily digest = "who needs a nudge today"** (interview 03).
3. **Positioning against substitutes:** works with any invoice (PDF upload or manual entry), sends from your own Gmail, and is free.

**Not pivoting**, because cluster C (emotion) plus cluster B (no system) are both High/Medium evidence and are not solved by prevention for people without leverage.
