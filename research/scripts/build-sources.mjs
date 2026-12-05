#!/usr/bin/env node
/* eslint-disable no-console -- CLI script */
/**
 * Single source of truth for the social-listening dataset (R1) and the
 * coding/counting step (R2).
 *
 *   node research/scripts/build-sources.mjs
 *
 * Writes:
 *   research/sources.csv          – one row per coded source
 *   research/data/theme-stats.json – frequency, severity, platform spread per theme
 *
 * Every `excerpt` below was copied verbatim from the live page at the URL on
 * 2026-12-05 (fetched page text, not search snippets). Usernames are never
 * stored; `author` is a role description only.
 */
import { writeFileSync, mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');

const HN = 'Hacker News';
const LI = 'LinkedIn';
const FU = 'Freelancers Union blog';
const DEV = 'DEV Community';
const SR = 'Survey / report';
const TP = 'Trustpilot (review)';

/**
 * @param {string} platform
 * @param {string} url
 * @param {string} date  YYYY-MM, or 'n.d.'
 * @param {string} author role only, never a name
 * @param {string} excerpt verbatim, <=50 words
 * @param {string} summary
 * @param {string[]} tags codebook codes (see research/codebook.md)
 * @param {1|2|3|4|5} severity
 * @param {string} workaround
 * @param {string} tool
 * @param {'yes'|'no'|'unclear'} wtp
 * @param {{approxDate?: boolean, vendor?: boolean}} [flags]
 */
const r = (
  platform,
  url,
  date,
  author,
  excerpt,
  summary,
  tags,
  severity,
  workaround,
  tool,
  wtp,
  flags = {},
) => ({
  platform,
  url,
  date,
  author,
  excerpt,
  summary,
  tags,
  severity,
  workaround,
  tool,
  wtp,
  approxDate: Boolean(flags.approxDate),
  vendor: Boolean(flags.vendor),
});

const HN1 = 'https://news.ycombinator.com/item?id=';

/* prettier-ignore */
export const SOURCES = [
  // ---------------- Hacker News ----------------
  r(HN, HN1 + '45537958', '2025-10', 'freelancer (client work)', `...project done client happy invoice sent then NOTHING????`, 'Every month invoices go unanswered after a happy delivery.', ['GHOSTED', 'CHASE_TIME', 'EMOTIONAL_COST'], 4, '"just checking in" email after a week; refreshes Stripe', 'Stripe; PayPal', 'unclear'),
  r(HN, HN1 + '45537958', '2025-10', 'consultant (13 yrs)', `If a client is always late paying invoices, asks for discounts or expects me to work for free, I drop them.`, 'Drops chronically late payers.', ['DROP_CLIENT'], 2, 'drops late payers', 'none', 'no'),
  r(HN, HN1 + '45537958', '2025-10', 'freelancer (fixed-price)', `If I'm doing fixed-price work, I require half of it paid up front`, 'Prevents lateness with 50% upfront.', ['PREVENTION'], 2, '50% upfront', 'none', 'no'),
  r(HN, HN1 + '45537958', '2025-10', 'contractor (cloud infrastructure)', `When I was a contractor I had set deliverables for projects and written agreement on payments for these milestones.`, 'Milestone payments in contract.', ['PREVENTION'], 1, 'milestone billing; stop work if unpaid', 'none', 'unclear'),
  r(HN, HN1 + '4817193', '2012-11', 'freelance web designer/developer', `Even if it cost you a bit, it makes payment way faster to arrive`, 'Pays for an online payment system because it speeds payment.', ['PREVENTION'], 2, '45/45/10 deposit schedule', 'online payment system', 'yes'),
  r(HN, HN1 + '4817193', '2012-11', 'freelance developer', `I invoice weekly. I include a detailed list of tasks completed in each invoice and the time taken per task.`, 'Weekly itemised invoices to keep payments small and regular.', ['PREVENTION'], 1, 'weekly itemised invoices', 'Toggl', 'no'),
  r(HN, HN1 + '4817193', '2012-11', 'freelance developer/consultant', `I have clients pay me up front. No, seriously.`, 'Full prepayment avoids chasing.', ['PREVENTION'], 1, 'prepayment / retainer', 'Harvest', 'unclear'),
  r(HN, HN1 + '4817193', '2012-11', 'freelancer', `I am owed over $1000 by some companies in US and UK for freelance work. Over 6 months ago now.`, 'Owed >$1000 for 6+ months; unsure whether to escalate.', ['CASHFLOW', 'ESCALATION'], 4, 'none yet', 'none', 'unclear'),
  r(HN, HN1 + '10203102', '2015-09', 'freelance web developer', `I keep getting the run around from a freelance web development client`, 'Client stalls; freelancer asks about legal options.', ['GHOSTED', 'ESCALATION'], 4, 'none yet', 'none', 'unclear'),
  r(HN, HN1 + '10203102', '2015-09', 'consultant', `Personally, I always use written contracts with clear payment and termination terms.`, 'Contract terms as prevention.', ['PREVENTION'], 1, 'retainer; stop work on missed payment', 'none', 'no'),
  r(HN, HN1 + '10203102', '2015-09', 'early-career freelancer', `I lost 2 grand this way when I was 17. I chalked it up to an (at the time) expensive life lesson.`, 'Wrote off $2k from a verbal-contract client.', ['CASHFLOW', 'WRITE_OFF'], 3, 'none', 'none', 'no'),
  r(HN, HN1 + '5984807', '2013-07', 'freelance designer/developer', `Typically, I do this by having an obfuscated statement embedded somewhere in the client's code`, 'Uses a kill switch in delivered code as payment leverage.', ['ESCALATION'], 2, 'kill switch removed on payment', 'none', 'no'),
  r(HN, HN1 + '5984807', '2013-07', 'freelancer', `I tend to use psychology with late paying clients.`, 'Chases on day 1 overdue and copies the CEO.', ['ESCALATION', 'CHASE_TIME'], 2, 'copies CEO; cites late fees', 'none', 'no'),
  r(HN, HN1 + '47638685', '2026-04', 'solo service provider', `I do Net 30, so I'd be out 2 months worth of services.`, 'Net-30 means carrying two months of unpaid work.', ['CASHFLOW', 'LONG_TERMS'], 3, 'accepts delay', 'none', 'no', { approxDate: true }),
  r(HN, HN1 + '47638685', '2026-04', 'service provider', `Switched to requiring 50% upfront for any new client work. Lost a couple of prospects`, '50% upfront costs some prospects.', ['PREVENTION'], 2, '50% upfront', 'none', 'no', { approxDate: true }),
  r(HN, HN1 + '47638685', '2026-04', 'service provider', `A delay of more than one month without justification = immediate suspension of service.`, 'Suspends service after a month late.', ['PREVENTION', 'ESCALATION'], 2, 'service suspension', 'none', 'no', { approxDate: true }),
  r(HN, HN1 + '14236416', '2017-05', 'consultant/freelancer', `normally I do not start to work before I received the money upfront`, 'Upfront payment per milestone.', ['PREVENTION'], 1, 'upfront per milestone', 'none', 'no'),
  r(HN, HN1 + '14236416', '2017-05', 'freelancer/consultant', `I'd go and have tea with them for an hour each Friday afternoon`, 'Spends an hour a week with the client accounts team to get paid.', ['CHASE_TIME'], 3, 'weekly visits to accounts team; considered factoring', 'factoring (considered)', 'unclear'),
  r(HN, HN1 + '14236416', '2017-05', 'freelance web developer', `I have only ran into a problem once.. a client forgot to pay me and I let it slide for the entire month.`, 'Let a forgotten invoice slide for a month instead of reminding.', ['NO_SYSTEM', 'EMOTIONAL_COST'], 3, 'reminder email; pause site updates', 'none', 'no'),
  r(HN, HN1 + '14236416', '2017-05', 'freelancer', `I paid the accountant to chase invoices`, 'Pays a human to do the chasing.', ['CHASE_TIME', 'AUTOMATION_WANTED'], 3, 'delegates chasing to accountant', 'accountant', 'yes'),
  r(HN, HN1 + '4443251', '2012-08', 'freelance software developer', `My first software development client invoice has went unpaid for a month now.`, 'First client invoice unpaid for a month.', ['GHOSTED', 'ESCALATION'], 3, 'reminder email', 'none', 'unclear'),
  r(HN, HN1 + '4443251', '2012-08', 'freelance software developer', `I'll take your advice by following up with an invoice overdue e-mail next week, then a final reminder 4 weeks later.`, 'Needed others to tell them what sequence to follow.', ['ESCALATION', 'NO_SYSTEM'], 3, 'overdue email → final reminder → small claims', 'none', 'unclear'),
  r(HN, HN1 + '4443251', '2012-08', 'freelance software developer', `I said fine but I will apply interest to the invoice`, 'Accepted a payment plan with interest.', ['CASHFLOW'], 2, 'payment plan + interest', 'none', 'no'),
  r(HN, HN1 + '4443251', '2012-08', 'consultant', `I require a retainer to be applied against final invoice for all but the best clients`, 'Retainer as prevention.', ['PREVENTION'], 1, 'retainer', 'none', 'no'),
  r(HN, HN1 + '15627432', '2017-11', 'consultant (US LLC, UK client)', `The client stopped talking to me or replying in anyway with a large bill (1 FTW, ~2 months).`, 'Client went silent on ~2 months of full-time work.', ['GHOSTED', 'CASHFLOW'], 5, 'none yet', 'none', 'unclear'),
  r(HN, HN1 + '15627432', '2017-11', 'freelancer', `I sent them the late invoice every two weeks for four or five months`, 'Manual fortnightly re-sends for months.', ['CHASE_TIME', 'NO_SYSTEM'], 4, 'fortnightly manual reminders', 'none', 'no'),
  r(HN, HN1 + '15627432', '2017-11', 'freelancer', `if the client misses a payment, work stops until they pay.`, 'Stop-work rule.', ['PREVENTION'], 1, 'stop work', 'none', 'unclear'),
  r(HN, HN1 + '15627432', '2017-11', 'consultant (US LLC)', `I ended up filing with a debt collection agency in the UK.`, 'Paid a collection agency (35% commission).', ['ESCALATION'], 4, 'collection agency', 'UK debt collection agency', 'yes'),
  r(HN, HN1 + '10297774', '2015-09', 'freelancer / small team', `I originally tracked the above manually using spreadsheets but it's so much nicer having a simple interface...`, 'Moved from spreadsheets to a tool with automatic late reminders.', ['NO_SYSTEM', 'AUTOMATION_WANTED'], 2, 'spreadsheets → Harvest auto-reminders', 'Harvest', 'yes'),
  r(HN, HN1 + '10297774', '2015-09', 'freelancer (2+ yrs)', `I've been freelancing for over 2 years now and I use Freshbooks ... for all my time tracking / invoicing.`, 'Already uses an invoicing tool.', ['TOOLS_IN_USE'], 1, 'FreshBooks + ChronoMate', 'FreshBooks', 'yes'),
  r(HN, HN1 + '10297774', '2015-09', 'small-team owner hiring contractors', `It did take an extra step and could have been better, but it wasn't a huge ordeal.`, 'Re-keys contractor time exports into accounting app.', ['TOOL_GAP'], 1, 'manual re-keying', 'Wave; QuickBooks', 'unclear'),
  r(HN, HN1 + '42607269', '2025-01', 'long-time freelancer', `I have never had a client who needed payment reminders. I invoice net 15 days.`, 'Counter-evidence: reminders never needed.', ['NOT_A_PROBLEM'], 1, 'net-15, trusted clients', 'spreadsheet', 'no'),
  r(HN, HN1 + '42607269', '2025-01', 'long-time freelancer', `None of them seem worth the trouble to me.`, 'Rejects invoicing tools entirely.', ['NOT_A_PROBLEM', 'TOOL_GAP'], 1, 'spreadsheet PDF template', 'spreadsheet', 'no'),
  r(HN, HN1 + '42607269', '2025-01', 'former FreshBooks user', `I've also found that the businesses I work with rarely use the payment links it generates.`, 'Clients ignore tool payment links; emails PDFs to AP inbox.', ['TOOL_GAP'], 2, 'emails PDF to ap@ inbox', 'FreshBooks', 'no'),
  r(HN, HN1 + '42607269', '2025-01', 'invoicing-startup founder', `I have used many other tools in the past, and I just think they can be designed better.`, 'Dissatisfied with existing invoicing tools.', ['TOOL_GAP'], 2, 'building own tool', 'various', 'unclear', { vendor: true }),
  r(HN, HN1 + '4285171', '2012-07', 'hourly freelance developer', `Over the last few years, I've spent WAY too much time chasing after money. I'm tired of it.`, 'Years of time lost chasing money.', ['CHASE_TIME', 'EMOTIONAL_COST'], 4, 'prepaid hours', 'Planscope (own)', 'unclear', { vendor: true }),
  r(HN, HN1 + '4285171', '2012-07', 'hourly freelance developer', `My current 6 month contract pays me in advance for 80 hours`, 'Prepaid hour blocks.', ['PREVENTION'], 1, 'prepaid hours', 'Planscope (own)', 'yes', { vendor: true }),
  r(HN, HN1 + '4285171', '2012-07', 'freelance developer/consultant', `One time I had a potential client balk at my $50 late fee`, 'Late-fee clauses can scare clients off.', ['PREVENTION', 'RELATIONSHIP'], 2, 'late-fee clause', 'none', 'no'),
  r(HN, HN1 + '45537969', '2025-10', 'freelancer', `Each month there is at least one client who does not pay my invoice.`, 'Recurring monthly late payer.', ['CASHFLOW', 'CHASE_TIME'], 4, 'manual follow-up', 'none', 'unclear'),
  r(HN, HN1 + '45537969', '2025-10', 'freelancer', `I absolutely despise sending follow up reminders it feels needy, awkward, and just a reframing of mental energy.`, 'Writing reminders feels needy and draining; wants AI reminders.', ['EMOTIONAL_COST', 'AUTOMATION_WANTED'], 5, 'manual follow-up', 'none (wants Stripe/PayPal-linked AI reminders)', 'unclear'),
  r(HN, HN1 + '45537969', '2025-10', 'former consultant', `I re-wrote my contract to get paid in advance each and every week (seldom every month).`, 'Weekly prepayment.', ['PREVENTION'], 1, 'weekly prepayment', 'none', 'no'),
  r(HN, HN1 + '47245791', 'n.d.', 'developer of a freelancer reminder tool', `Chase is a tool I built to fix this.`, 'Competitor: automated day-3/7/14 follow-ups.', ['AUTOMATION_WANTED'], 1, 'automated sequence', 'Chase', 'unclear', { vendor: true }),
  r(HN, HN1 + '47245791', 'n.d.', 'developer of a freelancer reminder tool', `then stops the moment the client pays. No manual "just checking in" emails.`, 'Competitor stops on payment (Stripe-linked); $19/mo Pro tier.', ['AUTOMATION_WANTED'], 2, 'automated sequence', 'Chase', 'unclear', { vendor: true }),
  r(HN, HN1 + '15237949', '2017-09', 'contractor', `I get a bit nervous and stressed if I have to remind clients to pay my invoices.`, 'Reminding causes stress.', ['EMOTIONAL_COST'], 4, 'drops repeat late payers', 'none', 'unclear'),
  r(HN, HN1 + '15237949', '2017-09', 'contractor (weekly invoices)', `If a client is regularly very late, I send a more serious email and if they can't get a grip on it, I dump them.`, 'Escalating email then drops client.', ['ESCALATION', 'DROP_CLIENT'], 3, 'escalating emails', 'none', 'unclear'),
  r(HN, HN1 + '15237949', '2017-09', 'contractor/consultant', `they are paid before I send them because I stipulate a retainer in the contract`, 'Retainer prevents lateness.', ['PREVENTION'], 1, 'retainer', 'none', 'unclear'),
  r(HN, HN1 + '21728436', '2019-12', 'small consulting firm owner', `having to send "Hey just wanted to check in about invoice #1113" emails 10 days after...`, 'Dislikes writing check-in emails.', ['EMOTIONAL_COST', 'CHASE_TIME'], 3, '"due on receipt" terms', 'none', 'unclear'),
  r(HN, HN1 + '33427370', '2022-11', 'contractor/consultant', `Sure, and I had to accept it because they would bully me into it.`, 'Forced to accept 90-day terms.', ['LONG_TERMS', 'CASHFLOW'], 3, 'accepted terms', 'none', 'unclear'),
  r(HN, HN1 + '33427370', '2022-11', 'contractor/consultant', `They know I don't have a choice to turn down that work just because I don't like the 90 day rule`, 'No leverage against long terms.', ['LONG_TERMS'], 3, 'accepted terms', 'none', 'unclear'),

  // ---------------- LinkedIn ----------------
  r(LI, 'https://www.linkedin.com/posts/lizzie-davey-4a85b575_i-currently-have-15000-in-outstanding-invoices-activity-7137359883716173825-iE1I', '2023-12', 'freelancer', `I currently have £15,000 in outstanding invoices. £4,700 of that is overdue.`, '~30% of receivables overdue.', ['CASHFLOW'], 4, 'none', 'none', 'unclear', { approxDate: true }),
  r(LI, 'https://www.linkedin.com/posts/lizzie-davey-4a85b575_i-currently-have-15000-in-outstanding-invoices-activity-7137359883716173825-iE1I', '2023-12', 'freelancer', `the last thing we need is to spend our already-limited time chasing you for payment.`, 'Chasing eats scarce time.', ['CHASE_TIME'], 4, 'none', 'none', 'unclear', { approxDate: true }),
  r(LI, 'https://www.linkedin.com/posts/lizzie-davey-4a85b575_i-currently-have-15000-in-outstanding-invoices-activity-7137359883716173825-iE1I', '2023-12', 'freelancer (commenter)', `I've started taking payment upfront to mitigate some of this.`, 'Upfront payment.', ['PREVENTION'], 2, 'upfront payment', 'none', 'unclear', { approxDate: true }),
  r(LI, 'https://www.linkedin.com/posts/melissamaehawkins_psa-do-not-hire-freelancers-if-you-have-activity-7117408581586403328-Z8qm', '2023-10', 'freelance social media strategist', `Days, weeks and months passed and I wasn't paid. My emails were ignored, the CEO even blocked me on social media.`, 'Emails ignored for months; blocked by client CEO.', ['GHOSTED', 'CASHFLOW'], 5, 'late clause; 50% upfront; legal', 'none', 'unclear', { approxDate: true }),
  r(LI, 'https://www.linkedin.com/posts/melissamaehawkins_psa-do-not-hire-freelancers-if-you-have-activity-7117408581586403328-Z8qm', '2023-10', 'small business owner (commenter)', `It's not enough money to take legal action without bankrupting us, but it's just enough that it really hurt us.`, 'Debt too small to litigate, too big to ignore.', ['CASHFLOW', 'ESCALATION'], 4, 'considered legal action', 'none', 'no', { approxDate: true }),
  r(LI, 'https://www.linkedin.com/posts/kmarford_its-2023-if-you-work-with-freelancers-or-activity-7021838681674043393-0xDh', '2023-01', 'freelancer (commenter)', `I'm willing to walk away from a client who makes me stress every month about getting paid.`, 'Monthly payment stress leads to dropping clients.', ['EMOTIONAL_COST', 'DROP_CLIENT'], 3, 'walks away', 'none', 'no', { approxDate: true }),
  r(LI, 'https://www.linkedin.com/posts/kmarford_its-2023-if-you-work-with-freelancers-or-activity-7021838681674043393-0xDh', '2023-01', 'freelance writer (commenter)', `I had to drop a long term client because they were consistently late (like really late), and it just got to be a hassle.`, 'Dropped a long-term client over chronic lateness.', ['DROP_CLIENT', 'CHASE_TIME'], 3, 'dropped client', 'none', 'no', { approxDate: true }),
  r(LI, 'https://www.linkedin.com/posts/robertballen_freelancing-copywriting-clients-activity-6972874367428960256-As-Y', '2022-09', 'freelance copywriter', `when I sent the invoice, they disappeared from the face of the planet.`, 'Client vanished at invoice time.', ['GHOSTED'], 4, 'none', 'none', 'unclear', { approxDate: true }),
  r(LI, 'https://www.linkedin.com/posts/robertballen_freelancing-copywriting-clients-activity-6972874367428960256-As-Y', '2022-09', 'freelance copywriter', `I followed up for weeks, chased the payment through other team members, and ultimately just had to let it go.`, 'Weeks of chasing, then wrote it off.', ['CHASE_TIME', 'WRITE_OFF'], 5, 'followed up then gave up', 'none', 'no', { approxDate: true }),
  r(LI, 'https://www.linkedin.com/posts/robertballen_freelancing-copywriting-clients-activity-6972874367428960256-As-Y', '2022-09', 'freelancer (commenter)', `Chasing unpaid invoices is awful and makes me feel guilty—which is crazy!`, 'Chasing triggers guilt.', ['EMOTIONAL_COST'], 4, 'none', 'none', 'unclear', { approxDate: true }),
  r(LI, 'https://www.linkedin.com/posts/robertballen_freelancing-copywriting-clients-activity-6972874367428960256-As-Y', '2022-09', 'freelancer (commenter)', `I decided to include a 50% upfront clause to my T&Cs. Hated doing it`, 'Upfront clause felt uncomfortable to impose.', ['PREVENTION', 'RELATIONSHIP'], 2, '50% upfront clause', 'none', 'unclear', { approxDate: true }),
  r(LI, 'https://www.linkedin.com/posts/robertballen_freelancing-copywriting-clients-activity-6972874367428960256-As-Y', '2022-09', 'freelance documentary filmmaker (commenter)', `I completed an entire 22-minute commissioned documentary! ... had 5K I was counting on! ... got zero.`, 'Lost a 5K commission entirely.', ['CASHFLOW', 'WRITE_OFF'], 5, 'none', 'none', 'no', { approxDate: true }),
  r(LI, 'https://www.linkedin.com/pulse/freelancers-even-taking-non-paying-clients-court-wont-laurence-blume', '2023-01', 'freelance copywriter', `I can recall no more than a handful of occasions on which I did not get paid.`, 'Counter-evidence: non-payment rare for this freelancer.', ['NOT_A_PROBLEM'], 1, 'none', 'none', 'unclear'),
  r(LI, 'https://www.linkedin.com/pulse/freelancers-even-taking-non-paying-clients-court-wont-laurence-blume', '2023-01', 'freelance copywriter', `I never worry if payment doesn't appear on 30 days. It rarely does.`, 'Lateness normalised; sends one chaser after 30 days.', ['LONG_TERMS', 'NORMALIZED'], 2, 'chaser email after 30 days', 'none', 'unclear'),
  r(LI, 'https://www.linkedin.com/pulse/freelancers-even-taking-non-paying-clients-court-wont-laurence-blume', '2023-01', 'freelance copywriter', `I chased this one for weeks, until eventually I had no option but to threaten legal action via the Small Claims track.`, 'Weeks of chasing ended in small claims.', ['CHASE_TIME', 'ESCALATION'], 4, 'small claims', 'none', 'unclear'),
  r(LI, 'https://www.linkedin.com/pulse/freelancers-even-taking-non-paying-clients-court-wont-laurence-blume', '2023-01', 'freelance copywriter', `Since I switched it into my terms last year, no client has batted an eyelid.`, 'Upfront fee in terms accepted by clients.', ['PREVENTION'], 1, 'upfront fee in T&Cs', 'none', 'unclear'),

  // ---------------- Freelancers Union blog ----------------
  r(FU, 'https://blog.freelancersunion.org/2015/12/01/freelancers-share-deadbeat-client-stories-best-advice/', '2015-12', 'lifestyle/editorial photographer', `I wear all the hats in my business and can't afford to operate on that kind of spec`, 'Solo operator cannot absorb long payment terms.', ['CASHFLOW', 'LONG_TERMS'], 3, 'renegotiated terms, then left client', 'none', 'no'),
  r(FU, 'https://blog.freelancersunion.org/2015/12/01/freelancers-share-deadbeat-client-stories-best-advice/', '2015-12', 'freelance writer', `For several months, I sent the agency owner bi-weekly emails reminding her that her invoice was overdue.`, 'Months of manual bi-weekly reminders.', ['CHASE_TIME', 'NO_SYSTEM'], 4, 'bi-weekly emails, then lawyer letter', 'email', 'unclear'),
  r(FU, 'https://blog.freelancersunion.org/2015/12/01/freelancers-share-deadbeat-client-stories-best-advice/', '2015-12', 'freelance writer', `In the future when working with smaller companies, I would absolutely require at least a 50% deposit.`, 'Deposit as future prevention.', ['PREVENTION'], 2, '50% deposit', 'none', 'unclear'),
  r(FU, 'https://blog.freelancersunion.org/2015/12/01/freelancers-share-deadbeat-client-stories-best-advice/', '2015-12', 'freelance web developer', `It did not end well as I had to walk away after wasting months of working without pay.`, 'Months of unpaid work written off.', ['WRITE_OFF', 'CASHFLOW'], 5, 'walked away', 'none', 'no'),
  r(FU, 'https://blog.freelancersunion.org/2015/12/01/freelancers-share-deadbeat-client-stories-best-advice/', '2015-12', 'founder, ex-freelancer (5 yrs)', `I did freelancing for about five years. As in any industry, you'll always run into clients that don't pay.`, 'Non-payment seen as inevitable.', ['NORMALIZED'], 2, '50% upfront', 'none', 'unclear'),
  r(FU, 'https://blog.freelancersunion.org/2015/12/01/freelancers-share-deadbeat-client-stories-best-advice/', '2015-12', 'freelance media specialist', `When I started freelancing/launched my small business, I was shocked at the amount of people who didn't want to pay me.`, 'New freelancers surprised by non-payment.', ['NORMALIZED', 'CASHFLOW'], 3, 'none', 'none', 'unclear'),
  r(FU, 'https://blog.freelancersunion.org/2015/09/23/who-one-freelancer-called-after-waiting-120-days-get-paid/', '2015-09', 'graphic designer', `So I searched online and found a collections agency that helped freelancers called Transworld Systems.`, 'Turned to a paid collections service.', ['ESCALATION'], 3, 'collections agency', 'Transworld Systems', 'yes'),
  r(FU, 'https://blog.freelancersunion.org/2015/09/23/who-one-freelancer-called-after-waiting-120-days-get-paid/', '2015-09', 'graphic designer', `All in all, I waited 120 days to get paid.`, '120-day wait.', ['CHASE_TIME', 'CASHFLOW'], 4, 'email + phone reminders', 'none', 'unclear'),
  r(FU, 'https://blog.freelancersunion.org/2015/09/23/who-one-freelancer-called-after-waiting-120-days-get-paid/', '2015-09', 'graphic designer', `I typically request a third up front, a third mid-way and a final payment upon delivery.`, 'Staged payments.', ['PREVENTION'], 1, 'thirds', 'none', 'unclear'),

  // ---------------- Alignable forum ----------------
  r('Alignable forum', 'https://www.alignable.com/rhinebeck-ny/forum/how-do-you-deal-with-a-client-who-takes-forever-to-pay/patrick-finnegan', '2018-06', 'small business owner', `We all send out 'friendly reminders' or even tepid threats of late charges.`, 'Reminders are soft and ineffective.', ['EMOTIONAL_COST', 'CHASE_TIME'], 3, 'reminders, phone, certified letter', 'none', 'unclear'),
  r('Alignable forum', 'https://www.alignable.com/rhinebeck-ny/forum/how-do-you-deal-with-a-client-who-takes-forever-to-pay/patrick-finnegan', '2018-06', 'small business owner', `We have clients that use our services and then have to wait 4-5 months before their projects are done and settled.`, '4–5 month settlement cycles.', ['LONG_TERMS', 'CASHFLOW'], 3, 'plans expenses around payment', 'none', 'unclear'),

  // ---------------- DEV Community ----------------
  r(DEV, 'https://dev.to/lululapeng/the-invoice-i-was-too-polite-to-chase-and-the-3-line-follow-up-i-send-now-2jc5', '2026-11', 'freelancer', `I once let a $1,800 final invoice sit unpaid for 19 days because I did not want to “bother” a client I liked.`, 'Delayed reminding to protect a liked relationship.', ['EMOTIONAL_COST', 'RELATIONSHIP'], 4, 'calendar-scheduled 4-step sequence', 'calendar', 'no', { approxDate: true, vendor: true }),
  r(DEV, 'https://dev.to/lululapeng/the-invoice-i-was-too-polite-to-chase-and-the-3-line-follow-up-i-send-now-2jc5', '2026-11', 'freelancer (commenter)', `I had the same thing happen with a final invoice, and the client paid within a day once I resurfaced it cleanly.`, 'A clean reminder got paid within a day.', ['EMOTIONAL_COST', 'REMINDER_WORKS'], 3, 'resurfaced invoice', 'none', 'no', { approxDate: true }),
  r(DEV, 'https://dev.to/lululapeng/the-invoice-i-was-too-polite-to-chase-and-the-3-line-follow-up-i-send-now-2jc5', '2026-11', 'freelancer (commenter)', `I also keep one simple running list of paid vs. unpaid invoices and check it every Friday`, 'Manual weekly tracking list.', ['NO_SYSTEM'], 2, 'weekly paid/unpaid list', 'none', 'no', { approxDate: true }),
  r(DEV, 'https://dev.to/landolio/the-awkward-conversation-every-freelancer-avoids-and-how-to-have-it-b25', '2026-03', 'UK freelancer', `Mine was 4 months. I got paid in the end. But only because I stopped being polite about it.`, 'Politeness delayed payment 4 months.', ['CHASE_TIME', 'EMOTIONAL_COST'], 4, 'firm follow-up', 'none', 'no', { approxDate: true, vendor: true }),
  r(DEV, 'https://dev.to/landolio/the-awkward-conversation-every-freelancer-avoids-and-how-to-have-it-b25', '2026-03', 'UK freelancer', `I stopped thinking of it as "chasing payment" and started thinking of it as "process."`, 'Reframes chasing as a scheduled process.', ['NO_SYSTEM', 'REMINDER_WORKS'], 2, 'reminder ladder to day 28', 'none', 'no', { approxDate: true, vendor: true }),
  r(DEV, 'https://dev.to/landolio/the-awkward-conversation-every-freelancer-avoids-and-how-to-have-it-b25', '2026-03', 'UK freelancer', `Because I got tired of rewriting the same emails:`, 'Fatigue from rewriting reminder emails.', ['CHASE_TIME', 'AUTOMATION_WANTED'], 3, 'templates', 'own free reminder generator', 'no', { approxDate: true, vendor: true }),
  r(DEV, 'https://dev.to/souptikdn/the-5-steps-that-get-freelancers-paid-without-sounding-desperate-526', '2026-11', 'freelancer (commenter)', `On bigger jobs I also split the final deliverable so the last chunk`, 'Holds back final deliverable.', ['PREVENTION'], 1, 'hold last deliverable', 'none', 'no', { approxDate: true }),
  r(DEV, 'https://dev.to/souptikdn/the-5-steps-that-get-freelancers-paid-without-sounding-desperate-526', '2026-11', 'freelancer (commenter)', `I learned the hard way that a date alone is not a plan: a lot of clients pay suppliers on one fixed run a month`, 'Client AP payment runs cause lateness.', ['LONG_TERMS', 'NO_SYSTEM'], 3, 'asks for payment-run day upfront', 'none', 'no', { approxDate: true }),

  // ---------------- Surveys / reports ----------------
  r(SR, 'https://www.ipse.co.uk/policy/research/financial-wellbeing/late-payment-within-the-self-employed-sector.html', 'n.d.', 'IPSE survey (UK self-employed)', `Over half of freelancers (54%) reported that have experienced a delay in payment from a client`, '54% experienced delayed payment.', ['CASHFLOW'], 4, 'none', 'none', 'unclear'),
  r(SR, 'https://www.ipse.co.uk/policy/research/financial-wellbeing/late-payment-within-the-self-employed-sector.html', 'n.d.', 'IPSE survey (UK self-employed)', `nearly one in five freelancers (18%) reported that they had to wait over three months for a payment from a client`, '18% waited 3+ months.', ['CASHFLOW', 'LONG_TERMS'], 4, 'none', 'none', 'unclear'),
  r(SR, 'https://www.ipse.co.uk/policy/research/financial-wellbeing/late-payment-within-the-self-employed-sector.html', 'n.d.', 'IPSE survey (UK self-employed)', `One in three freelancers (34%) also stated that they frequently chase for late payments`, '34% frequently chase; 22% use software with recurring reminders.', ['CHASE_TIME', 'TOOLS_IN_USE'], 4, 'frequent chasing', 'accounting software w/ reminders (22%)', 'unclear'),
  r(SR, 'https://www.ipse.co.uk/policy/research/financial-wellbeing/late-payment-within-the-self-employed-sector.html', 'n.d.', 'IPSE survey (UK self-employed)', `Almost half (49%) of freelancers reported that they felt stressed or anxious as a result of late payment`, '49% stressed or anxious.', ['EMOTIONAL_COST'], 4, 'none', 'none', 'unclear'),
  r(SR, 'https://www.ipse.co.uk/policy/research/financial-wellbeing/late-payment-within-the-self-employed-sector.html', 'n.d.', 'IPSE survey (UK self-employed)', `the average amount currently owed to freelancers rising to £5,230`, 'Avg £5,230 owed.', ['CASHFLOW'], 4, 'none', 'none', 'unclear'),
  r(SR, 'https://www.hellobonsai.com/blog/late-freelance-payment', '2026-01', 'Bonsai invoice data (100k+ freelancers)', `29% of invoices were paid at least a day late.`, '29% of invoices late.', ['CASHFLOW'], 3, 'none', 'Bonsai reminders', 'unclear', { vendor: true }),
  r(SR, 'https://www.hellobonsai.com/blog/late-freelance-payment', '2026-01', 'Bonsai invoice data (100k+ freelancers)', `The largest invoices of over $20,000 were 3 times more likely to be paid late than an invoice of under $100.`, 'Bigger invoices more often late.', ['CASHFLOW'], 3, 'none', 'none', 'unclear', { vendor: true }),
  r(SR, 'https://www.hellobonsai.com/blog/late-freelance-payment', '2026-01', 'Bonsai invoice data (100k+ freelancers)', `female freelancers were paid late 31% of the time, versus 24% of the time for male freelancers.`, 'Gender gap in late payment.', ['CASHFLOW'], 2, 'none', 'none', 'unclear', { vendor: true }),
  r(SR, 'https://remote.com/en-au/blog/reversing-late-payment-culture', '2025-02', 'Remote Contractor Management Report 2025', `85% of freelancers have their invoices paid late at least some of the time.`, '85% paid late sometimes.', ['CASHFLOW'], 4, 'none', 'none', 'unclear', { vendor: true }),
  r(SR, 'https://remote.com/en-au/blog/reversing-late-payment-culture', '2025-02', 'Remote Contractor Management Report 2025', `just over 21% of freelancers are paid late (or not at all) over half the time`, '21% paid late most of the time.', ['CASHFLOW'], 4, 'none', 'none', 'unclear', { vendor: true }),

  // ---------------- Product Hunt ----------------
  r('Product Hunt', 'https://www.producthunt.com/p/nudge-21/how-do-you-currently-follow-up-on-unpaid-invoices', '2026-04', 'founder of a reminder tool', `most freelancers send one reminder and give up, leaving thousands unpaid every year`, 'Claim (unsupported) that one reminder is typical.', ['NO_SYSTEM', 'WRITE_OFF'], 2, 'none', 'own product', 'unclear', { approxDate: true, vendor: true }),

  // ---------------- Trustpilot (Wave reviews) ----------------
  r(TP, 'https://ie.trustpilot.com/review/waveapps.com?page=4', '2026-08', 'small business owner', `Wave is currently holding over $15,000 in customer funds while our case remains under escalation.`, 'Invoicing tool held customer payments.', ['TOOL_GAP'], 3, 'support escalation', 'Wave', 'unclear'),
  r(TP, 'https://ie.trustpilot.com/review/waveapps.com?page=4', '2026-07', 'food consulting business owner', `Then I had a $4500 payment returned to my client with no explanation from Wave.`, 'Payment reversed by tool.', ['TOOL_GAP'], 3, 'none', 'Wave', 'unclear'),
  r(TP, 'https://ie.trustpilot.com/review/waveapps.com?page=4', '2026-07', 'coach', `If any clients file a dispute, you will immediately lose access to the system. On top of that, Wave will attempt to keep your funds.`, 'Account lock on disputes.', ['TOOL_GAP'], 3, 'none', 'Wave', 'unclear'),
  r(TP, 'https://ie.trustpilot.com/review/waveapps.com?page=4', '2026-07', 'marketing business owner', `They held a payment for over fourteen business days. When I requested support, they couldn't even tell me when it would be released.`, 'Payment held 14+ business days.', ['TOOL_GAP'], 3, 'none', 'Wave', 'unclear'),

  // ---------------- Creative Boom / Fstoppers ----------------
  r('Creative Boom', 'https://www.creativeboom.com/tips/how-to-deal-with-late-payments-on-invoices-without-feeling-rude-or-awkward/', '2018-03', 'freelance writer / PR business owner (sponsored article)', `I use it for Creative Boom and my own PR business`, 'Uses automated overdue reminders in accounting tool.', ['AUTOMATION_WANTED', 'TOOLS_IN_USE'], 2, 'automatic reminders', 'FreeAgent', 'unclear', { vendor: true }),
  r('Creative Boom', 'https://www.creativeboom.com/tips/how-to-deal-with-late-payments-on-invoices-without-feeling-rude-or-awkward/', '2018-03', 'freelance writer / PR business owner (sponsored article)', `It won't necessarily ensure payment is made`, 'Automation alone does not guarantee payment.', ['TOOL_GAP'], 2, 'automatic reminders', 'FreeAgent', 'unclear', { vendor: true }),
  r('Fstoppers', 'https://fstoppers.com/business/one-freelancers-nightmare-late-payment-story-and-how-she-got-her-money-392376', '2019-07', 'freelance screenplay adapter (commenter)', `I had no money for Christmas. Couldn't buy anyone a single gift.`, 'Personal hardship from late payment.', ['CASHFLOW', 'EMOTIONAL_COST'], 5, 'quit client', 'none', 'no'),
  r('Fstoppers', 'https://fstoppers.com/business/one-freelancers-nightmare-late-payment-story-and-how-she-got-her-money-392376', '2019-07', 'freelance contractor (commenter)', `Hearing this, I decided not to sue the company (too much hassle, too much distraction, and possibly not enough gain)...`, 'Legal route not worth it.', ['ESCALATION', 'WRITE_OFF'], 3, 'dropped client', 'none', 'no'),
  r('Fstoppers', 'https://fstoppers.com/business/one-freelancers-nightmare-late-payment-story-and-how-she-got-her-money-392376', '2019-07', 'freelancer (commenter)', `I've been afraid of including late payment fees in my contracts for a while for fear that enforcing them...`, 'Fears late fees will hurt relationships.', ['RELATIONSHIP', 'EMOTIONAL_COST'], 3, 'considering late-fee clause', 'none', 'no'),
];

/* ---------------------------- output ---------------------------- */

const csvCell = (v) => {
  const s = String(v ?? '');
  return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
};

const COLUMNS = [
  'source_id',
  'platform',
  'url',
  'date',
  'date_approx',
  'author_type',
  'excerpt',
  'summary',
  'pain_tags',
  'severity',
  'current_workaround',
  'tool_mentioned',
  'willingness_to_pay_signal',
  'author_promotes_own_product',
  'verification',
];

const rows = SOURCES.map((s, i) => ({
  source_id: `S${String(i + 1).padStart(3, '0')}`,
  platform: s.platform,
  url: s.url,
  date: s.date,
  date_approx: s.approxDate ? 'yes' : 'no',
  author_type: s.author,
  excerpt: s.excerpt,
  summary: s.summary,
  pain_tags: s.tags.join(';'),
  severity: s.severity,
  current_workaround: s.workaround,
  tool_mentioned: s.tool,
  willingness_to_pay_signal: s.wtp,
  author_promotes_own_product: s.vendor ? 'yes' : 'no',
  verification: 'page_fetched_verbatim_2026-12-05',
}));

writeFileSync(
  join(ROOT, 'sources.csv'),
  [COLUMNS.join(','), ...rows.map((row) => COLUMNS.map((c) => csvCell(row[c])).join(','))].join('\n') + '\n',
);

/** @type {Record<string, {count:number, sevSum:number, platforms:Set<string>, ids:string[]}>} */
const themes = {};
for (const row of rows) {
  for (const tag of row.pain_tags.split(';')) {
    const t = (themes[tag] ??= { count: 0, sevSum: 0, platforms: new Set(), ids: [] });
    t.count += 1;
    t.sevSum += Number(row.severity);
    t.platforms.add(row.platform);
    t.ids.push(row.source_id);
  }
}

const strength = (n, p) => (n >= 15 && p >= 3 ? 'High' : n >= 5 ? 'Medium' : 'Low');
const stats = Object.entries(themes)
  .map(([tag, t]) => {
    const avg = t.sevSum / t.count;
    return {
      tag,
      count: t.count,
      avgSeverity: Number(avg.toFixed(2)),
      score: Number((t.count * avg).toFixed(1)),
      platforms: t.platforms.size,
      evidence: strength(t.count, t.platforms.size),
      ids: t.ids,
    };
  })
  .sort((a, b) => b.score - a.score);

const platforms = [...new Set(rows.map((r) => r.platform))];
mkdirSync(join(ROOT, 'data'), { recursive: true });
writeFileSync(
  join(ROOT, 'data', 'theme-stats.json'),
  JSON.stringify(
    {
      generatedFrom: 'research/scripts/build-sources.mjs',
      totalSources: rows.length,
      platforms: platforms.length,
      platformCounts: Object.fromEntries(
        platforms.map((p) => [p, rows.filter((r) => r.platform === p).length]),
      ),
      vendorAuthored: rows.filter((r) => r.author_promotes_own_product === 'yes').length,
      wtp: {
        yes: rows.filter((r) => r.willingness_to_pay_signal === 'yes').map((r) => r.source_id),
        no: rows.filter((r) => r.willingness_to_pay_signal === 'no').length,
        unclear: rows.filter((r) => r.willingness_to_pay_signal === 'unclear').length,
      },
      themes: stats,
    },
    null,
    2,
  ),
);

console.log(`sources: ${rows.length} across ${platforms.length} platforms`);
console.table(stats.map(({ ids: _ids, ...rest }) => rest));
