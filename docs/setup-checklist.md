# Accounts & keys checklist (Stage 3 pause)

Everything here is free and needs no credit card. Put each value in `.env.local` (local) **and** in Vercel → Project → Settings → Environment Variables (production). Never paste secrets into chat. Tell me "done" and which steps you finished.

## 1. Supabase (≈5 min)

1. Go to https://supabase.com/dashboard → **New project** (Free plan). Pick a region near you and save the DB password somewhere safe.
2. **Project Settings → API**: copy
   - Project URL → `NEXT_PUBLIC_SUPABASE_URL`
   - `anon` / publishable key → `NEXT_PUBLIC_SUPABASE_ANON_KEY`
   - `service_role` / secret key → `SUPABASE_SERVICE_ROLE_KEY` (**server only**)
3. **SQL Editor** → run every file in `supabase/migrations/` **in filename order**.
4. **Authentication → Sign In / Providers → User Signups** → turn on **Allow anonymous sign-ins** → Save. The landing page's "Try with a sample invoice" depends on it (added in Stage 8: it was missing here, so the demo failed in production).
5. **Authentication → URL Configuration**:
   - Site URL: `http://localhost:3000` (change to your Vercel URL after section 5)
   - Redirect URLs: `http://localhost:3000/auth/callback`, `https://<your-vercel-app>.vercel.app/auth/callback`

## 2. Google Cloud OAuth client (≈10 min) – used for login _and_ Gmail

1. https://console.cloud.google.com → create a project called "Nudge".
2. **APIs & Services → Library** → enable **Gmail API**.
3. **OAuth consent screen** → External → app name "Nudge", your email as support/developer contact → Scopes: add `openid`, `email`, `profile`, `https://www.googleapis.com/auth/gmail.send` → **Test users**: add your own Gmail (and up to 100 testers later) → keep Publishing status = **Testing**.
4. **Credentials → Create credentials → OAuth client ID** → Web application. **Authorized redirect URIs**:
   - `https://<your-project-ref>.supabase.co/auth/v1/callback` (Supabase login)
   - `http://localhost:3000/api/gmail/callback`
   - `https://<your-vercel-app>.vercel.app/api/gmail/callback`
5. Copy the Client ID and secret → `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`.
6. Supabase → **Authentication → Providers → Google** → enable it and paste the same Client ID and secret.

## 3. Generate local secrets (run in a terminal, paste the output into env)

```powershell
node -e "console.log('TOKEN_ENCRYPTION_KEY=' + require('crypto').randomBytes(32).toString('base64'))"
```

```powershell
node -e "console.log('CRON_SECRET=' + require('crypto').randomBytes(32).toString('hex'))"
```

## 4. Gemini + Groq (≈3 min)

1. https://aistudio.google.com/apikey → **Create API key** → `GEMINI_API_KEY`.
2. (Fallback) https://console.groq.com/keys → create a key → `GROQ_API_KEY`.

## 5. GitHub + Vercel (≈5 min)

1. Let me commit and push this repo to `github.com/yashikapanjwani22/Nudge-AI-Assistant` (I'll ask first).
2. https://vercel.com/new → import the repo → Framework: Next.js → add all env vars from `.env.example` → Deploy. Set `NEXT_PUBLIC_APP_URL` to the Vercel URL and `NEXT_PUBLIC_APP_ENV=production`.
3. Go back and update the Supabase Site URL and the Google redirect URIs with the real Vercel URL.

## 6. Can wait until Stage 6/7 (do now if you like)

- **Brevo**: https://app.brevo.com → Senders & IPs → add and verify a single sender (your email) → SMTP & API → API keys → `BREVO_API_KEY`, `BREVO_SENDER_EMAIL`.
- **PostHog** (current): https://posthog.com → sign up (US cloud) → create a project → Settings → Project → **Project API key** (`phc_…`) → `NEXT_PUBLIC_POSTHOG_KEY`, and `NEXT_PUBLIC_ANALYTICS_PROVIDER=posthog`. In project settings turn **Discard client IP data** on. Optional but needed for account deletion to reach PostHog: Settings → User → Personal API keys → new key with scope **person: write** → `POSTHOG_PERSONAL_API_KEY`, plus the numeric **Project ID** → `POSTHOG_PROJECT_ID`.
- **Mixpanel** (to switch back: set `NEXT_PUBLIC_ANALYTICS_PROVIDER=mixpanel`): https://mixpanel.com → create a project (US or EU data residency) → Project settings → token → `NEXT_PUBLIC_MIXPANEL_TOKEN` and `MIXPANEL_TOKEN` (same value).
- **GitHub Actions secrets** (repo → Settings → Secrets and variables → Actions): `APP_URL` = Vercel URL, `CRON_SECRET` = same as Vercel.

## Done when

- `npm run dev` → http://localhost:3000 → **Sign in with Google** → you land on "Welcome to Nudge" → Continue → Dashboard says "Hi <your name>".
