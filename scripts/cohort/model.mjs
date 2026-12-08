/**
 * SYNTHETIC cohort: the behaviour model.
 *
 * Every probability below is an ASSUMPTION, written down so the rehearsal is honest:
 * the funnel the cohort produces is a consequence of these numbers, not evidence
 * about real freelancers. Each one is anchored to the research or the Stage 8
 * usability walkthrough (also SYNTHETIC) so it can be checked against real data.
 *
 *   research/personas.md · docs/usability-review.md · research/synthesis.md
 *
 * Randomness is seeded, so the same cohort (people, invoices, choices) is produced
 * on every run; only the AI's wording and the timings differ.
 */

export const COHORT_SEED = 20261207;
export const COHORT_SIZE = 30;
export const EMAIL_DOMAIN = 'synthetic.nudge.test'; // .test is reserved (RFC 2606): undeliverable

/** mulberry32: small, fast, deterministic. */
export function rng(seed) {
  let a = seed >>> 0;
  const next = () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  return {
    next,
    /** true with probability p */
    chance: (p) => next() < p,
    /** integer in [min, max] */
    int: (min, max) => min + Math.floor(next() * (max - min + 1)),
    /** one element */
    pick: (arr) => arr[Math.floor(next() * arr.length)],
  };
}

/**
 * Per-persona behaviour. `why` cites the source of each assumption.
 * @typedef {typeof PERSONAS.maya} Persona
 */
export const PERSONAS = {
  maya: {
    label: 'P1 Maya',
    share: 12, // of 30
    why: 'Relationship-protecting creative; reads every email; worried about sounding needy (personas.md P1, usability #4).',
    timeZones: ['Europe/London', 'America/New_York', 'Europe/Berlin'],
    tones: ['friendly', 'friendly', 'balanced'],
    currencies: ['USD', 'GBP', 'EUR'],
    amount: [600, 3500],
    invoicesPerMonth: [3, 8],
    baselineDaysLate: [10, 30],
    tools: ['Word / Google Docs / PDF', 'Stripe / PayPal invoices', 'Wave', 'FreshBooks'],
    p: {
      onboard: 0.9,
      addInvoice: 0.75, // has a late invoice, but adding it means admitting the client is late
      pdf: 0.35,
      overdue: 0.6, // share of invoices already past due when added
      review: 0.95, // opens the draft before doing anything (P1 wants to read every email)
      edit: 0.55, // softens the wording
      regenerate: 0.25,
      regenerateTone: 'friendly',
      sendNow: 0.6, // sends the first reminder of an overdue invoice the same day
      secondInvoice: 0.2,
      feedback: 0.3,
      rating: [4, 5],
    },
  },
  arjun: {
    label: 'P2 Arjun',
    share: 11,
    why: 'Busy contractor; wants speed and a paper trail; several overdue invoices (personas.md P2, usability #6, #9).',
    timeZones: ['Asia/Kolkata', 'Asia/Kolkata', 'Asia/Singapore'],
    tones: ['balanced', 'firm', 'balanced'],
    currencies: ['INR', 'INR', 'USD'],
    amount: [400, 4000], // USD-equivalent; INR is scaled below
    invoicesPerMonth: [6, 20],
    baselineDaysLate: [15, 45],
    tools: ['Spreadsheet', 'Zoho Invoice', 'QuickBooks', 'Word / Google Docs / PDF'],
    p: {
      onboard: 0.93,
      addInvoice: 0.85,
      pdf: 0.65, // has the PDF to hand, doesn't want to type
      overdue: 0.7,
      review: 0.7,
      edit: 0.15,
      regenerate: 0.1,
      regenerateTone: 'firm',
      sendNow: 0.85,
      secondInvoice: 0.45,
      feedback: 0.3,
      rating: [3, 5],
    },
  },
  sam: {
    label: 'P3 Sam',
    share: 7,
    why: 'New freelancer; needs reassurance; hesitant to connect accounts or chase at all (personas.md P3, usability #3).',
    timeZones: ['America/Chicago', 'America/Los_Angeles', 'Australia/Sydney'],
    tones: ['friendly', 'friendly', 'balanced'],
    currencies: ['USD', 'USD', 'AUD'],
    amount: [150, 900],
    invoicesPerMonth: [1, 4],
    baselineDaysLate: [5, 25],
    tools: ['Word / Google Docs / PDF', 'Spreadsheet', 'Other', 'Stripe / PayPal invoices'],
    p: {
      onboard: 0.8, // the privacy question comes up before onboarding is done
      addInvoice: 0.55, // "is this client even late enough to chase?"
      pdf: 0.25,
      overdue: 0.5,
      review: 0.9,
      edit: 0.35,
      regenerate: 0.3,
      regenerateTone: 'friendly',
      sendNow: 0.4, // fear of seeming pushy (research insight 1)
      secondInvoice: 0.1,
      feedback: 0.35,
      rating: [3, 5],
    },
  },
};

/** Chance, per simulated day, that an invoice with ≥1 reminder sent gets paid (advance.mjs). */
export const DAILY_PAY_CHANCE_AFTER_REMINDER = 0.12;

export const FIRST_NAMES = [
  'Maya',
  'Lena',
  'Priya',
  'Tom',
  'Ines',
  'Kofi',
  'Hana',
  'Diego',
  'Zara',
  'Noah',
  'Aisha',
  'Ravi',
  'Mei',
  'Omar',
  'Sofia',
  'Arjun',
  'Elif',
  'Jonas',
  'Nia',
  'Kenji',
  'Lucia',
  'Sam',
  'Tara',
  'Felix',
  'Amara',
  'Vikram',
  'Chloe',
  'Mateo',
  'Yara',
  'Ben',
];
export const LAST_NAMES = [
  'Rao',
  'Fischer',
  'Okafor',
  'Silva',
  'Novak',
  'Haddad',
  'Kim',
  'Moreau',
  'Patel',
  'Larsen',
  'Mensah',
  'Costa',
  'Ito',
  'Byrne',
  'Kaur',
  'Duarte',
  'Yilmaz',
  'Varga',
  'Shah',
  'Lind',
];
export const CLIENTS = [
  'Harbor & Pine Studio',
  'Quillstone Media',
  'Bluefin Analytics',
  'Copperleaf Foods',
  'Northwind Travel',
  'Saffron Labs',
  'Atlas Freight',
  'Kestrel Apparel',
  'Lumen Health',
  'Orchard Lane Books',
  'Pixelmint Games',
  'Riverstone Legal',
  'Tidewater Hotels',
  'Verdant Energy',
  'Willow & Co',
];

/** Synthetic edits a persona makes to a draft (kept short; the edit-distance metric sees them). */
export const EDITS = {
  // After the greeting line, whatever it says.
  maya: (body) => body.replace(/^([^\n]*\n)/, '$1\nHope your week is going well!\n'),
  arjun: (body) => `${body}\n\nInvoice copy attached again for your records.`,
  sam: (body) => `${body}\n\nNo worries if this has already gone through!`,
};

/** SYNTHETIC feedback lines, picked by rating. */
export const FEEDBACK = {
  5: ['Took two minutes. The first draft was already how I would say it.', ''],
  4: ['Good drafts. I would like to see the whole sequence before saving.', ''],
  3: ['Not sure when the next one goes out without opening the invoice.', ''],
};
