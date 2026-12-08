import { z } from 'zod';

/**
 * Environment access, validated with zod.
 *
 * - `publicEnv` is safe in client bundles (NEXT_PUBLIC_* only). The values are
 *   referenced literally so Next.js can inline them at build time.
 * - `serverEnv()` validates server-only secrets lazily, on first use, so a
 *   missing optional integration (e.g. Brevo) doesn't break unrelated routes.
 */

const publicSchema = z.object({
  NEXT_PUBLIC_SUPABASE_URL: z.url(),
  NEXT_PUBLIC_SUPABASE_ANON_KEY: z.string().min(20),
  NEXT_PUBLIC_APP_URL: z.url().default('http://localhost:3000'),
  // Analytics: which provider receives events. Unset = whichever has a key (PostHog first).
  NEXT_PUBLIC_ANALYTICS_PROVIDER: z.enum(['posthog', 'mixpanel', 'none']).optional(),
  NEXT_PUBLIC_POSTHOG_KEY: z.string().optional(), // project API key (public by design, phc_…)
  NEXT_PUBLIC_POSTHOG_REGION: z.enum(['us', 'eu']).default('us'),
  NEXT_PUBLIC_MIXPANEL_TOKEN: z.string().optional(),
  NEXT_PUBLIC_APP_ENV: z.enum(['development', 'preview', 'production']).default('development'),
});

export const publicEnv = publicSchema.parse({
  NEXT_PUBLIC_SUPABASE_URL: process.env.NEXT_PUBLIC_SUPABASE_URL,
  NEXT_PUBLIC_SUPABASE_ANON_KEY: process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY,
  NEXT_PUBLIC_APP_URL: process.env.NEXT_PUBLIC_APP_URL || undefined,
  NEXT_PUBLIC_ANALYTICS_PROVIDER: process.env.NEXT_PUBLIC_ANALYTICS_PROVIDER || undefined,
  NEXT_PUBLIC_POSTHOG_KEY: process.env.NEXT_PUBLIC_POSTHOG_KEY || undefined,
  NEXT_PUBLIC_POSTHOG_REGION: process.env.NEXT_PUBLIC_POSTHOG_REGION || undefined,
  NEXT_PUBLIC_MIXPANEL_TOKEN: process.env.NEXT_PUBLIC_MIXPANEL_TOKEN || undefined,
  NEXT_PUBLIC_APP_ENV: process.env.NEXT_PUBLIC_APP_ENV || undefined,
});

/**
 * The analytics provider in use, or null when none is configured (tracking is a no-op).
 * @returns {'posthog' | 'mixpanel' | null}
 */
export function analyticsProvider() {
  const chosen = publicEnv.NEXT_PUBLIC_ANALYTICS_PROVIDER;
  if (chosen === 'none') return null;
  if (chosen === 'posthog') return publicEnv.NEXT_PUBLIC_POSTHOG_KEY ? 'posthog' : null;
  if (chosen === 'mixpanel') return publicEnv.NEXT_PUBLIC_MIXPANEL_TOKEN ? 'mixpanel' : null;
  if (publicEnv.NEXT_PUBLIC_POSTHOG_KEY) return 'posthog';
  return publicEnv.NEXT_PUBLIC_MIXPANEL_TOKEN ? 'mixpanel' : null;
}

const serverSchema = z.object({
  SUPABASE_SERVICE_ROLE_KEY: z.string().min(20),
  LLM_PROVIDER: z.enum(['gemini', 'groq']).default('gemini'),
  GEMINI_API_KEY: z.string().optional(),
  GEMINI_MODEL: z.string().default('gemini-3.5-flash-lite'),
  GROQ_API_KEY: z.string().optional(),
  GROQ_MODEL: z.string().default('llama-3.3-70b-versatile'),
  // AI attempts per user per 24 h (the free-tier quota is shared by everyone).
  LLM_DAILY_LIMIT_PER_USER: z.coerce.number().int().min(1).default(40),
  GOOGLE_CLIENT_ID: z.string().optional(),
  GOOGLE_CLIENT_SECRET: z.string().optional(),
  TOKEN_ENCRYPTION_KEY: z
    .string()
    .refine((v) => Buffer.from(v, 'base64').length === 32, 'must be 32 bytes, base64-encoded')
    .optional(),
  CRON_SECRET: z.string().min(24).optional(),
  BREVO_API_KEY: z.string().optional(),
  BREVO_SENDER_EMAIL: z.email().optional(),
  BREVO_SENDER_NAME: z.string().default('Nudge'),
  MIXPANEL_TOKEN: z.string().optional(),
  // US by default; EU-residency projects use https://api-eu.mixpanel.com
  MIXPANEL_API_HOST: z.url().default('https://api.mixpanel.com'),
  // Optional, server only: lets "Delete my account" delete the PostHog person.
  // A personal API key with the person:write scope, and the numeric project ID.
  POSTHOG_PERSONAL_API_KEY: z.string().optional(),
  POSTHOG_PROJECT_ID: z.string().regex(/^\d+$/).optional(),
});

/** @type {z.infer<typeof serverSchema> | undefined} */
let cachedServerEnv;

/**
 * Server-only environment. Throws a readable error listing every invalid key.
 * @returns {z.infer<typeof serverSchema>}
 */
export function serverEnv() {
  if (typeof window !== 'undefined') throw new Error('serverEnv() called in the browser');
  if (!cachedServerEnv) {
    // Blank `KEY=` lines (unconfigured integrations) count as unset, not as invalid values.
    const raw = Object.fromEntries(Object.entries(process.env).filter(([, v]) => v !== ''));
    const parsed = serverSchema.safeParse(raw);
    if (!parsed.success) {
      const keys = parsed.error.issues.map((i) => `${i.path.join('.')}: ${i.message}`).join('; ');
      throw new Error(`Invalid server environment – ${keys}`);
    }
    cachedServerEnv = parsed.data;
  }
  return cachedServerEnv;
}

/**
 * Asserts that optional keys required by a feature are present.
 * @template {keyof z.infer<typeof serverSchema>} K
 * @param {string} feature
 * @param {K[]} keys
 * @returns {Required<Pick<z.infer<typeof serverSchema>, K>>}
 */
export function requireEnv(feature, keys) {
  const env = serverEnv();
  const missing = keys.filter((k) => !env[k]);
  if (missing.length) throw new Error(`${feature} is not configured: missing ${missing.join(', ')}`);
  return /** @type {any} */ (env);
}
