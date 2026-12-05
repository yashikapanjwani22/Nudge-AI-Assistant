# Prioritization – RICE

**Reach** = estimated share of the first 100 users who would use the feature in their first month. **Impact**: 3 = massive, 2 = high, 1 = medium, 0.5 = low, 0.25 = minimal. **Confidence**: 100%, 80% or 50%, based on research evidence strength. **Effort** = person-weeks.
RICE = R × I × C / E.

| #   | Feature                                        | Reach | Impact | Conf. | Effort | **RICE** | Evidence (research)                                                                   | Decision                                                              |
| --- | ---------------------------------------------- | ----- | ------ | ----- | ------ | -------- | ------------------------------------------------------------------------------------- | --------------------------------------------------------------------- |
| 1   | AI reminder drafts (3-step, tone-aware)        | 90    | 3      | 80%   | 1.5    | **144**  | EMOTIONAL_COST High (S040, S059, S077), CHASE_TIME "rewriting the same emails" (S082) | MVP                                                                   |
| 2   | Manual invoice entry + reminder schedule       | 100   | 2      | 100%  | 1      | **200**  | NO_SYSTEM Medium (S022, S026)                                                         | MVP                                                                   |
| 3   | Review-before-send + approval queue            | 80    | 2      | 80%   | 1      | **128**  | RELATIONSHIP (S077, S104); interview 01                                               | MVP                                                                   |
| 4   | Manual mode (copy / mailto / I sent it)        | 70    | 2      | 80%   | 0.5    | **224**  | Gmail trust unknown; beginners (interview 07)                                         | MVP                                                                   |
| 5   | Mark paid → cancel reminders                   | 100   | 2      | 100%  | 0.5    | **400**  | Guardrail; competitors stop on payment (S043)                                         | MVP                                                                   |
| 6   | Sample invoice / demo mode                     | 80    | 1      | 80%   | 0.5    | **128**  | Activation <3 min goal                                                                | MVP                                                                   |
| 7   | Dashboard (outstanding, overdue, recovered)    | 90    | 1      | 80%   | 1      | **72**   | CASHFLOW High (S050)                                                                  | MVP                                                                   |
| 8   | PDF upload + AI extraction                     | 50    | 1      | 50%   | 1.5    | **17**   | Works with existing invoices (interview 05); TOOLS_IN_USE Low                         | MVP (needed for "works with any invoice" positioning; low confidence) |
| 9   | Gmail send from own address                    | 40    | 2      | 50%   | 1.5    | **27**   | Deliverability; S034 (PDF to AP inbox)                                                | MVP (auto-send depends on it)                                         |
| 10  | Daily digest email ("who needs a nudge today") | 60    | 1      | 50%   | 0.5    | **60**   | Mental load (S051); interview 03                                                      | MVP                                                                   |
| 11  | Optional pre-due heads-up step                 | 40    | 1      | 50%   | 0.25   | **80**   | S077, S081; interview 02                                                              | MVP (added by synthesis)                                              |
| 12  | Auto-pause on client reply (read Gmail)        | 50    | 1      | 50%   | 2      | **12.5** | GHOSTED vs. replies; needs restricted scope                                           | Next                                                                  |
| 13  | CC a second contact on Step 3                  | 25    | 1      | 50%   | 0.5    | **25**   | S013, S045                                                                            | Next                                                                  |
| 14  | Per-client "payment run day"                   | 20    | 1      | 50%   | 0.5    | **20**   | S084                                                                                  | Next                                                                  |
| 15  | Late fee / interest line (opt-in)              | 15    | 0.5    | 50%   | 0.5    | **7.5**  | Late fees cause friction (S038, S104)                                                 | Later                                                                 |
| 16  | Payment links (Stripe)                         | 30    | 0.5    | 50%   | 2      | **3.75** | Clients rarely use them (S034)                                                        | Later                                                                 |
| 17  | WhatsApp reminders                             | 20    | 1      | 50%   | 3      | **3.3**  | No evidence in dataset                                                                | Later                                                                 |

**Notes**

- #8 and #9 score low on RICE but stay in the MVP because the scope requires them and they back the positioning ("any invoice", "your own email"). Both have cheap fallbacks (manual entry, manual mode). They are good candidates to cut if time runs short.
- Reach estimates are assumptions. Revisit them after launch with Mixpanel feature usage.
