# Launch post drafts

Edit them into your own voice before posting. Every claim below is true today. Don't add user numbers or results until you have them. Links: https://nudge-ai-assistant.vercel.app

## LinkedIn

> I built a small tool for something most freelancers quietly dread: the "just checking in" email.
>
> Before writing any code I read 104 public conversations where freelancers talk about late payments. The surprise wasn't that clients pay late. It was _why_ the first reminder goes out late: people hold back because they don't want to sound needy or upset a client they like.
>
> So Nudge doesn't try to be another invoicing tool. You upload the invoice you already sent (or type it in), and it drafts three reminders in your tone (friendly, a follow-up, a final notice) and schedules them. You approve each one before it goes out, from your own Gmail or any mail app. Mark the invoice paid and everything stops.
>
> It's free while in beta, and you can try a sample invoice without signing up: https://nudge-ai-assistant.vercel.app
>
> If you freelance, I'd really value 2 minutes of honest feedback, especially on whether the drafts sound like you.

## X thread

1. Freelancers: the hardest part of getting paid late isn't the money, it's sending the first "just checking in" email. I built a free tool that writes and schedules those reminders for you. 🧵
2. I started with research, not code: 104 public posts and threads about late payment. The pattern: people delay the first reminder because asking for money feels awkward, then follow up ad hoc with no plan.
3. Nudge: upload the invoice you already sent → it drafts friendly → follow-up → final notice in your tone → you approve each one → it sends from your Gmail (or you copy it). Mark paid and it stops.
4. Things it deliberately doesn't do: create invoices, touch your money, read your inbox, or email a client without your OK (unless you turn on auto-send).
5. Try a sample invoice, no sign-up: https://nudge-ai-assistant.vercel.app. Feedback very welcome, especially from designers and writers.

## Indie Hackers ("Show IH")

**Title:** I researched 104 freelancer conversations about late payment, then built the reminder tool they described

> **The problem.** Late payment is common, but the research showed the real bottleneck is emotional: the first reminder gets delayed because asking feels needy, and follow-up has no system.
>
> **What I built.** Nudge works on top of whatever invoicing you already use. Upload the PDF (AI reads the client, amount and due date) or type it in. It drafts three reminders in your tone, schedules them, and waits for your approval. It sends from your own Gmail or you copy it into any mail app. Marking it paid cancels the rest.
>
> **Decisions that came from the research:** never touch money (trust in payment-holding tools is fragile), approve-before-send by default (people protect client relationships), and a manual mode for anyone who won't connect Gmail.
>
> **Stack, all free tiers:** Next.js, Supabase, Gemini, Gmail API, Brevo, GitHub Actions, Vercel.
>
> **What I'd love feedback on:** do the drafts sound like you? Where did you get stuck?
>
> Try a sample, no sign-up: https://nudge-ai-assistant.vercel.app

## Show HN

**Title:** Show HN: Nudge – AI-drafted payment reminders for freelancers, sent from your Gmail

**First comment:**

> Hi HN. Nudge drafts and schedules payment reminders for invoices you've already sent. You can try it without an account (the sample invoice button), and nothing is emailed in the demo.
>
> Some implementation details people here may care about:
>
> - **Exactly-once sending:** an atomic Postgres claim (`UPDATE … FOR UPDATE SKIP LOCKED`) moves reminders to "sending"; a send with an unknown outcome is marked failed, never retried, so a client can't get the same email twice. Tested with concurrent cron runs and double clicks.
> - **Gmail permissions:** only `gmail.send`, with the refresh token encrypted (AES-256-GCM). No inbox access.
> - **AI:** Gemini reads the PDF with prompt-injection-resistant instructions and schema validation; drafts go through deterministic checks (amount, invoice number, due date, payment details present) with a template fallback. On my synthetic eval set: 35/35 fields extracted, 20/20 drafts passed.
> - Everything runs on free tiers.
>
> I'd especially like to hear where it breaks.

## Reddit (value-first; check each subreddit's self-promotion rules)

**Title:** What finally got me to send payment reminders on time (a 3-step sequence + templates)

> Late-payment threads here keep landing on the same advice, so here's a sequence that's worked well in the conversations I've read:
>
> 1. **On the due date:** friendly. Invoice number, amount, due date and how to pay, in two sentences. Assume it slipped.
> 2. **7 days late:** ask for a payment date. Still polite, but specific.
> 3. **14 days late:** final notice. Clear, courteous, and say what happens next (pausing work, if that's true for you).
>
> Mark it paid the moment it lands, and stop the sequence.
>
> Disclosure: I built a free tool that drafts and schedules exactly this sequence in your tone (you approve every email): https://nudge-ai-assistant.vercel.app. Happy to share the templates either way.

## Product Hunt

- **Name:** Nudge
- **Tagline (≤ 60 chars):** Payment reminders you don't have to write
- **Description:** Nudge writes and schedules the reminders you've been putting off: friendly, then firm, never awkward. Upload the invoice you already sent, approve each email, and send it from your own Gmail. Free in beta.
- **Topics:** Freelance, Productivity, Artificial Intelligence
- **Maker comment:** Before building, I read 104 public freelancer conversations about late payment. The bottleneck wasn't forgetting. It was dreading the first ask. Nudge removes the writing and the remembering, and keeps you in control: nothing reaches a client without your OK. I'd love to know whether the drafts sound like you.
