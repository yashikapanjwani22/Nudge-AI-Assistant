# Launch plan

**Goal (PRD §10):** 50 signed-up freelancers in the first 2 weeks, remote-only, zero budget.
**Product:** https://nudge-ai-assistant.vercel.app · free beta · post drafts in [launch-posts.md](launch-posts.md).

## 1. Before launch (blockers first)

| #   | Task                                                                                                                                                                                                                                                                                                                                                                                     | Who      | Why                                                                                                                      |
| --- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------- | ------------------------------------------------------------------------------------------------------------------------ |
| 1   | **Google Cloud → Google Auth Platform → Audience → Publish app** (Testing → In production).                                                                                                                                                                                                                                                                                              | You      | **Blocker.** In Testing mode only hand-added test users can sign in with Google, so strangers from a post can't sign up. |
| 2   | Expect the **"Google hasn't verified this app"** screen on **Connect Gmail** (`gmail.send` is a sensitive scope). Sign-in itself uses basic scopes. Until Google verifies the app (weeks, needs a demo video and privacy URL), Gmail connect is capped at 100 users. Manual mode (Copy / Open in mail app / I sent it) works for everyone, and the landing page doesn't depend on Gmail. | You      | Sets expectations; mention it in the FAQ reply template below.                                                           |
| 3   | **Analytics token:** Mixpanel if it's activated, otherwise switch to PostHog (about an hour: two files and the docs). Add both env vars in Vercel, redeploy, check Live View.                                                                                                                                                                                                            | You + me | Without it launch-day behaviour is lost; Stage 10 needs the data.                                                        |
| 4   | Brevo digest sender on a domain you control (or accept the risk).                                                                                                                                                                                                                                                                                                                        | You      | Known risk from Stage 6: a `@gmail.com` sender isn't DMARC-aligned, so digests may land in Spam.                         |
| 5   | Optional: Groq API key (free) as the AI fallback.                                                                                                                                                                                                                                                                                                                                        | You      | Gemini free tier is the only provider today. Per-user daily AI limit (40 attempts) is in place either way.               |
| 6   | Smoke test in a private window on the live URL: landing → sample → sign up → onboarding → add invoice → reminders scheduled → mark paid → feedback.                                                                                                                                                                                                                                      | You      | Acceptance: landing to first scheduled reminder in < 3 min.                                                              |
| 7   | Delete test invoices from your own account (#1042, TEST-1043) so your dashboard screenshots are clean.                                                                                                                                                                                                                                                                                   | You      | Screenshots for posts.                                                                                                   |
| 8   | Capture assets: 3 screenshots (landing, invoice with reminder sequence, dashboard) and a 30–45 s screen recording of the sample flow. Use DEMO DATA only.                                                                                                                                                                                                                                | You      | Every channel performs better with a visual; no real client data on screen.                                              |

## 2. Channels and order

The research sample was developer-heavy (Hacker News = 47% of sources) and couldn't reach Reddit or X, so launch is also the first test of whether designers and writers (P1 Maya) feel the pain.

| Day | Channel                                                          | Format                                      | Rules to respect                                                                                                     |
| --- | ---------------------------------------------------------------- | ------------------------------------------- | -------------------------------------------------------------------------------------------------------------------- |
| D0  | LinkedIn (your profile)                                          | Builder story + screenshot                  | —                                                                                                                    |
| D0  | X                                                                | 5-post thread + recording                   | —                                                                                                                    |
| D1  | Indie Hackers                                                    | "Show IH" product post                      | Lead with the story and lessons, not a pitch.                                                                        |
| D2  | Hacker News                                                      | Show HN                                     | Show HN rules: something people can try, no sign-up wall (the sample needs none). Post a first comment with context. |
| D3+ | r/freelance, r/graphic_design, r/copywriting, r/Upwork, r/webdev | Value-first post or the weekly promo thread | **Read each subreddit's rules first.** Most allow self-promotion only in designated threads. Disclose you built it.  |
| D5  | Product Hunt                                                     | Launch page                                 | Schedule for 12:01 a.m. PT; reply to every comment on the day.                                                       |
| D7+ | Freelancer Slack/Discord communities you're already part of      | Ask for feedback, not signups               | Only where you're a member and promotion is allowed.                                                                 |

## 3. Launch-day loop

1. Post, then stay available for 2–3 hours to answer every comment.
2. Every 2 hours, check Mixpanel/PostHog Live View, Vercel logs (errors) and the GitHub Actions cron run.
3. Log every piece of feedback (comments, DMs, in-app Feedback) in a sheet: who, quote, theme, persona guess.
4. Fix anything that blocks sign-up or adding an invoice the same day. Batch everything else for Stage 10.

**Reply templates**

- _"Does it read my email?"_ No. It only asks for permission to send, and Gmail is optional: you can copy each reminder into any mail app.
- _"Google says the app isn't verified"_ That's expected while Google reviews it. It covers sending only, and you can skip Gmail and use manual mode.
- _"Why not just take a deposit?"_ You should when you can! Nudge is for the clients where you can't: ongoing work, net-30 terms you didn't choose.

## 4. Success metrics (first 14 days)

Definitions in [PRD §8](PRD.md) and [tracking-plan.md](tracking-plan.md). The board filters `is_demo = false` and `environment = production`.

| Metric                                                                    | Target              | If missed, first thing to check                               |
| ------------------------------------------------------------------------- | ------------------- | ------------------------------------------------------------- |
| Signups (`sign_up_completed`)                                             | 50                  | Which channel brought traffic but no signups                  |
| Activation (invoice + drafts within 24 h)                                 | ≥ 40% of signups    | Funnel step with the largest drop                             |
| AI quality: reminders sent unedited                                       | ≥ 50%               | Edits per tone; rewrite usage                                 |
| Gmail connected                                                           | tracked, no target  | Unverified-app screen drop-off                                |
| Guardrails: failed sends < 2%, sends on paid invoices = 0, feedback ≥ 4.0 | hard limits         | Vercel logs, `reminders.error`, Feedback text                 |
| North Star: $ recovered after ≥ 1 reminder                                | first non-zero week | Too early to judge in 14 days; invoices take weeks to be paid |

## 5. Risks during launch

| Risk                                                | Mitigation                                                                                             |
| --------------------------------------------------- | ------------------------------------------------------------------------------------------------------ |
| Gemini free-tier quota exhausted by a traffic spike | Per-user daily limit; drafts fall back to templates and PDF reading to typing it in. Add a Groq key.   |
| Demo abuse (scripted anonymous sign-ups)            | `/demo` is POST-only; Supabase rate-limits anonymous sign-ins; demo accounts auto-delete after 7 days. |
| Spam complaints about reminders                     | Sent from the user's own Gmail, approval by default, max one per invoice per day, stops when paid.     |
| Vercel Hobby limits                                 | The app is light (static marketing pages, short functions). Watch Vercel usage on launch day.          |

## 6. After launch → Stage 10

Export the events after two weeks (or when there are ≥ 30 signups). Find the biggest funnel drop-off, ship two improvements, and update `docs/iteration-log.md` and the [case study](case-study.md).
