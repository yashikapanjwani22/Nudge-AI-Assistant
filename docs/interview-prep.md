# Interview prep: Nudge

## The 60-second pitch

Freelancers get paid late a lot, but when I read 104 public conversations about it, the real problem wasn't forgetting. People delay the first reminder because asking for money feels needy, and then they follow up with no system. So I built Nudge: you add the invoice you already sent, it drafts three reminders in your tone (friendly, follow-up, final notice) and schedules them, and you approve each one before it goes out from your own Gmail. It never touches money and stops when you mark the invoice paid. It's live, it runs entirely on free tiers, and I tracked it with a North Star of money recovered after at least one reminder.

## Likely questions

**Why this problem?**
It's frequent (54% of freelancers have had a payment delayed in the survey data) and recurring, and the research showed a specific, solvable bottleneck: the emotional cost of the first ask.

**How did you do research without access to users?**
Public sources: 104 verbatim quotes with URLs and dates, coded with a codebook. I added synthetic interviews to stress-test ideas, but labelled them and never counted them as evidence. The biggest limit is a developer-heavy sample (Hacker News was 47%), so launch is designed to test the designer/writer persona explicitly.

**What surprised you?**
"Just take a deposit" was the most common advice (21 sources). That told me experienced freelancers with leverage aren't the market. It sharpened the positioning to "for the clients you can't ask for a deposit."

**How did you prioritize?**
RICE over 17 features. PDF extraction scored low (17) but stayed because "works with any invoice" is the positioning, and it has a fallback (typing it in). Auto-pause on client reply scored 12.5 and needs inbox-read access, so it's in "Next".

**Why approve-before-send by default? Isn't automation the point?**
People protect client relationships; one bad email to a good client costs more than the time saved. Auto-send exists as an opt-in, and the share of users who turn it on is one of the metrics that tests this assumption.

**What's your North Star and why?**
Money recovered after at least one Nudge reminder, per week. It's the outcome users care about, and requiring a sent reminder ties it to Nudge's contribution. Its weakness is lag: invoices take weeks to be paid, so activation and AI quality are the early indicators.

**How do you know the AI is good enough?**
A synthetic eval set: 35/35 extraction fields, 20/20 drafts passing deterministic checks, prompt injection ignored. In production the measure is the share of reminders sent unedited and the average edit distance. Users also confirm every extracted field, with low-confidence ones highlighted.

**What could go wrong with AI here?**
A wrong amount or invoice number in an email to a client. Mitigations: extraction is always confirmed by the user, drafts must contain the exact invoice facts or they're rejected, and there's a template fallback.

**How do you avoid sending the same reminder twice?**
An atomic database claim moves each reminder to "sending" exactly once, every later write checks that state, and a send whose outcome is unknown is marked failed instead of retried. I tested concurrent scheduler runs and double clicks.

**Tell me about a time you found a serious problem.**
See STAR 1.

**What would you do next?**
Launch to 50 users, then use the funnel to find the biggest drop-off. Likely candidates: the Gmail unverified-app screen and the add-invoice step. Product bets for later: auto-pause when the client replies, and a per-client "payment run day".

## STAR stories

**1. The broken demo (quality under pressure)**

- **S:** Before launch, I ran a usability walkthrough on the live site.
- **T:** Confirm a new visitor could reach a scheduled reminder in under 3 minutes.
- **A:** The primary button, "Try with a sample invoice", failed on production. I traced it to an authentication setting (anonymous sign-ins) that was never enabled because the setup checklist missed it. I got it enabled, fixed the checklist, and added a scripted check.
- **R:** The demo works again, and the root cause (a missing setup step) can't silently recur for the next environment.

**2. The slow demo (diagnosing with data)**

- **S:** The live demo took 6.3–8.8 seconds.
- **T:** Make the first impression fast without paid infrastructure.
- **A:** I measured each request, saw the server ran in Washington while the database was in Tokyo, and pinned the server to Tokyo with one config line.
- **R:** 1.3–4.8 seconds, the slow end being a cold start, at zero cost.

**3. Designing AI for failure**

- **S:** The free Gemini tier occasionally hung, and has a shared daily quota.
- **T:** Keep the core flow working regardless.
- **A:** Added output caps, a timeout with one retry, template fallbacks for drafts, typing-it-in for extraction, and a per-user daily limit.
- **R:** Every AI step has a non-AI path. The eval went from intermittent failures to 20/20 drafts passing.

**4. Saying no (scope)**

- **S:** Payment links and WhatsApp reminders were tempting.
- **T:** Keep the MVP shippable and trustworthy.
- **A:** Research showed clients ignore payment links (S034) and trust in money-handling tools is fragile. RICE scored both under 4.
- **R:** "Never touches your money" became a selling point instead of a gap.

## Numbers to remember

104 sources · 10 platforms · 4 personas · 17 features (RICE) · 13 tracked events · 35/35 fields · 20/20 drafts · 30 unit + 10 DB tests · 9 usability fixes · demo 6–9 s → 1.3–4.8 s · $0 infrastructure.
