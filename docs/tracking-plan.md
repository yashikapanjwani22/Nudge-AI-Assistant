# Tracking plan

**Provider (2026-12-08): PostHog**, while the Mixpanel account waits for approval. The events, properties and metrics below are the same for both; only the tool changes. `NEXT_PUBLIC_ANALYTICS_PROVIDER` picks it (`posthog` | `mixpanel` | `none`).

**Libraries:** `src/lib/analytics/` exposes one API (`track`, `updatePerson`, `deletePerson` on the server; `identify`, `track`, `reset` in the browser) over two providers:

- **PostHog:** `posthog-js` in the browser, lazy-loaded through the first-party `/ingest` rewrite. Autocapture, pageviews, session recording, surveys and flags are off. The capture API (`/batch/`) on the server.
- **Mixpanel:** `mixpanel-browser` through `/mp`, plus the HTTP ingestion API.

Server calls run with `after()`, so they never slow or fail a response. `shared.js` holds bucketing and a PII filter that drops any email/name/invoice-number/subject/body property.

**Differences:**

- PostHog has no person-property increment, so `invoices_count`, `paid_invoices_count` and `total_recovered_usd` are Mixpanel-only. No metric below depends on them.
- Deleting a PostHog person needs `POSTHOG_PERSONAL_API_KEY` and `POSTHOG_PROJECT_ID`.
  **Identity:** `identify(user.id)` after login. `reset()` on logout.
  **Super properties:** `app_version`, `environment` (`development` | `preview` | `production`), `is_demo`, `is_synthetic`, `origin` (`server` | `web`). Geolocation is off on both sides (`$geoip_disable` in PostHog, `ip=0` in Mixpanel).
  **Privacy:** never send emails, client names, invoice numbers or invoice contents. Amounts go only as `amount_usd_bucket`: `"<100" | "100-500" | "500-2k" | "2k+"`. Non-USD amounts are converted with a static rate table (approximate, which is fine for bucketing).
  **Demo exclusion:** every event from demo accounts, and every event about a sample (DEMO DATA) invoice, has `is_demo=true`. All production reports filter `is_demo = false`.

**Synthetic cohort (Stage 10):** the 30 SYNTHETIC test accounts from `scripts/cohort` are **not** demo. Their events and people profiles carry `is_synthetic = true` (plus people property `persona`), so they can be analysed on their own (`is_synthetic` is true) and excluded from real-user reports (`is_synthetic` is false).

## Events

| Event                        | Where                                    | Properties                                                                                                         |
| ---------------------------- | ---------------------------------------- | ------------------------------------------------------------------------------------------------------------------ |
| `sign_up_completed`          | server (auth callback, first login only) | `method` (`google`)                                                                                                |
| `onboarding_completed`       | server (onboarding action)               | `baseline_days_late`, `baseline_invoices_per_month`, `current_invoice_tool`, `default_tone`                        |
| `gmail_connected`            | server (OAuth callback)                  | —                                                                                                                  |
| `gmail_connect_failed`       | server                                   | `reason`                                                                                                           |
| `invoice_upload_started`     | client                                   | —                                                                                                                  |
| `invoice_extracted`          | server                                   | `success`, `fields_low_confidence_count`, `latency_ms`, `provider`, `reason` (on failure)                          |
| `invoice_added`              | server                                   | `source` (`pdf`/`manual`/`demo`), `currency`, `amount_usd_bucket`, `days_until_due`, `reminder_offsets_customized` |
| `reminder_draft_generated`   | server                                   | `step`, `tone`, `provider`, `latency_ms`                                                                           |
| `reminder_draft_regenerated` | server                                   | `step`, `new_tone`, `ai_generated`                                                                                 |
| `reminder_approved`          | server (Approve & send, or I sent it)    | `step`, `edited`, `edit_distance_pct`, `channel`                                                                   |
| `reminder_sent`              | server (cron or manual "I sent it")      | `step`, `channel`, `days_overdue`, `edited`                                                                        |
| `invoice_marked_paid`        | server                                   | `days_to_paid`, `days_late`, `reminders_sent_before_paid`, `amount_usd_bucket`, `nudge_helped`                     |
| `dashboard_viewed`           | client                                   | —                                                                                                                  |
| `feedback_submitted`         | server (Stage 8: no feedback form yet)   | `rating`                                                                                                           |

`nudge_helped` is `null` when the event first fires. The follow-up answer is sent as a second event, `invoice_marked_paid`, with `answer_only=true`. Filter on `answer_only` for the "Did Nudge help?" chart.

## People properties

`signup_date`, `invoices_count`, `paid_invoices_count`, `total_recovered_usd`, `approval_mode`, `gmail_connected`.
These are updated server-side with `people.set` / `people.increment` when the relevant events happen.

## Metric definitions

| Metric         | Definition                                                                                                                                                                                                    |
| -------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **North Star** | Insights → `invoice_marked_paid` where `reminders_sent_before_paid ≥ 1` → **sum of `amount_usd`** (server also sends exact `amount_usd` as a number for this event only, rounded to the dollar) → weekly      |
| Activation     | Funnel: `sign_up_completed` → `invoice_added` → `reminder_draft_generated`, conversion window 24h                                                                                                             |
| Outcome        | Insights → `invoice_marked_paid` → average `days_late`, compared with the average of the `baseline_days_late` people property                                                                                 |
| AI quality     | `reminder_sent` → % where `edited = false`; average `edit_distance_pct` from `reminder_approved`                                                                                                              |
| Retention      | Retention report: first event `reminder_draft_generated`, return event `invoice_added`, weeks 2–4                                                                                                             |
| Guardrails     | `reminder_sent` vs failed sends (`reminder_send_failed` is logged server-side in `reminders.error` and reported via a SQL view); paid-invoice sends (SQL check = 0); average `rating` on `feedback_submitted` |

## Building the dashboard "Nudge – PM Dashboard" in PostHog

1. PostHog → **Dashboards** → **New dashboard** → blank → name it **Nudge – PM Dashboard**.
2. Dashboard filters: `is_demo` = false, `is_synthetic` = false, `environment` = production. Duplicate it as **Nudge – SYNTHETIC rehearsal** with `is_synthetic` = true (and no environment filter).
3. **Activation funnel:** New insight → Funnels → `sign_up_completed` → `invoice_added` → `reminder_draft_generated` → conversion window 1 day → Save to dashboard. Add a second funnel `invoice_added` → `reminder_sent` (the Stage 10 send-now metric), broken down by person property `persona` on the rehearsal dashboard.
4. **Retention:** Retention → start `reminder_draft_generated`, return `invoice_added`, weekly.
5. **North Star:** Trends → `invoice_marked_paid` → property value **sum** of `amount_usd`, filter `reminders_sent_before_paid` ≥ 1, weekly.
6. **AI quality:** Trends → `reminder_sent` total, breakdown `edited`; and `reminder_approved` → **average** of `edit_distance_pct`.
7. **Paths:** User paths starting at `sign_up_completed`.
8. **Outcome:** Trends → `invoice_marked_paid` → average `days_late`.
9. **Guardrail:** Trends → `feedback_submitted` → average `rating`.
10. Check events arriving in **Activity** (live events) while clicking through the app.

## Building the board in Mixpanel (when switching back)

1. Mixpanel → **Boards** → **New board** → name it **Nudge – PM Dashboard**.
2. Board filter (top): **`is_demo` is false**, **`is_synthetic` is false** and **`environment` = production**. Duplicate the board with `is_synthetic` is true for the rehearsal view.
3. **Activation funnel:** Add → Funnels → steps `sign_up_completed`, `invoice_added`, `reminder_draft_generated` → Conversion criteria: _within 1 day_ → Save to board.
4. **Retention:** Add → Retention → _A_ = `reminder_draft_generated`, _B_ = `invoice_added` → weekly, 0–4 weeks → Save.
5. **North Star trend:** Add → Insights → `invoice_marked_paid` → measure **Sum of `amount_usd`** → filter `reminders_sent_before_paid` ≥ 1 → line chart, weekly → Save.
6. **AI quality:** Add → Insights → `reminder_sent` → Total → breakdown by `edited` → stacked bar, weekly. Add a second metric: `reminder_approved` → **Average of `edit_distance_pct`** → Save.
7. **Flows:** Add → Flows → starting event `sign_up_completed` → 4 steps after → Save.
8. **Outcome:** Add → Insights → `invoice_marked_paid` → Average of `days_late` → weekly → Save.
9. **Guardrail:** Add → Insights → `feedback_submitted` → Average of `rating` → Save.
10. Verify each event in **Events → Live View** while you click through the deployed app (Stage 7).
