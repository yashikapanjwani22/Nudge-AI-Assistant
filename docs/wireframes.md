# Low-fi wireframes (ASCII)

## 1. Landing `/`

```
┌──────────────────────────────────────────────────────────────┐
│ Nudge                                         [Sign in]      │
├──────────────────────────────────────────────────────────────┤
│  Stop putting off the "just checking in" email.              │
│  Nudge writes and schedules your payment reminders —         │
│  friendly, then firm, never awkward.                         │
│                                                              │
│  [ Try with a sample invoice ]   [ Sign in with Google ]     │
│                                                              │
│  ✓ Works with any invoice (PDF or typed)                     │
│  ✓ You approve every email   ✓ Sends from your own Gmail     │
│                                                              │
│  How it works:  1 Add invoice → 2 Review drafts → 3 Get paid │
│  For the clients you can't ask for a deposit.                │
└──────────────────────────────────────────────────────────────┘
```

## 2. Onboarding `/onboarding` (3 steps, progress dots)

```
Step 1 of 3  ● ○ ○             Step 2 of 3  ● ● ○              Step 3 of 3  ● ● ●
Your name      [_________]     Default tone                    Invoices / month   [ 5 ▾]
Business name  [_________]     ( ) Friendly (•) Balanced ( ) Firm   Avg days paid late [14 ▾]
Timezone       [Asia/Kolkata▾] Approval                        Invoicing tool    [PDF/Docs ▾]
                               (•) Review before sending       "We use this to show you
                               ( ) Auto-send (needs Gmail)      how much faster you get paid."
[Next →]                       [← Back] [Next →]               [← Back] [Finish]
```

## 3. Dashboard `/dashboard`

```
┌ Nudge ─────────── Dashboard  Invoices  Settings ─────── (avatar) ┐
│ ⚠ 2 reminders need your approval   [Review now]                  │
│ ┌Outstanding┐ ┌Overdue───┐ ┌Recovered┐ ┌Days late────────────┐   │
│ │ $4,250    │ │ $1,800   │ │ $2,100  │ │ 6 days (was 14)     │   │
│ └───────────┘ └──────────┘ └─────────┘ └─────────────────────┘   │
│ [+ Add invoice]                                                  │
│ Client        Invoice  Amount   Due      Status     Next nudge   │
│ Acme Studio   #1042    $1,800   Nov 20   OVERDUE    Dec 4 (Step2)│
│ Lumen Ltd     #1043    $2,450   Dec 15   UNPAID     Dec 15       │
│ Empty state: "No invoices yet. [Try a sample] or [Add one]"      │
└──────────────────────────────────────────────────────────────────┘
```

## 4. Add invoice `/invoices/new`

```
[ Upload PDF ] | [ Type it in ]
┌ drop zone: Drop invoice PDF (max 5 MB) ┐   → "Reading your invoice…" (spinner)
Client name   [Acme Studio      ]
Client email  [ap@acme.com      ] ⚠ low confidence – please check
Invoice #     [1042]   Amount [1800] [USD▾]
Issue date    [2026-11-05]  Due date [2026-11-20]
Payment instructions [Bank transfer to …        ]
Reminders:  [ ] Heads-up 3 days before   ☑ Due date   ☑ +7 days   ☑ +14 days  (edit days)
[Save & draft reminders]
```

## 5. Invoice detail `/invoices/[id]` – reminder timeline

```
#1042 · Acme Studio · $1,800 · due Nov 20 · OVERDUE 12 days     [Mark as paid]
─────────────────────────────────────────────────────────────────────────────
● Step 1 · Nov 20 · SENT (gmail)            "Invoice #1042 – friendly reminder"
● Step 2 · Dec 4  · NEEDS APPROVAL
   Subject [Invoice #1042 – payment date?          ]
   Body    [Hi Sam, following up on invoice #1042…  ]
   Tone  Friendly ──●──── Firm   [↻ Regenerate]
   [Approve & send] [Copy] [Open in mail app] [I sent it] [Skip]
○ Step 3 · Dec 11 · SCHEDULED (final notice)               [Edit]
```

## 6. Settings `/settings`

```
Profile: name, business, timezone
Defaults: tone, approval mode, [ ] allow mentioning paused work in final notice
          [ ] allow late-fee mention
Gmail: Connected as you@gmail.com [Disconnect]  | [Connect Gmail]
Danger zone: [Delete my account and all data]
```

## 7. Mark-paid modal

```
Mark #1042 as paid?  Paid on [today ▾]   → 1 pending reminder will be cancelled.
[Confirm]
──→ "🎉 Paid! Did Nudge help you get paid?"  [Yes] [No]
```
