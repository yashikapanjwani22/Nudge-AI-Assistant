import { NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { createAdminClient } from '@/lib/supabase/admin';
import { createSampleInvoice } from '@/server/services/demo';

/**
 * F10 – "Try with a sample invoice" from the landing page, no sign-up needed.
 * Signs the visitor in as a Supabase anonymous user, flags the profile is_demo
 * (excluded from analytics), and opens a DEMO DATA invoice with its reminders.
 * POST-only so crawlers and link previews can't create demo users.
 * @param {Request} request
 */
export async function POST(request) {
  const to = (path) => NextResponse.redirect(new URL(path, request.url), { status: 303 });
  const supabase = await createClient();

  const { data: current } = await supabase.auth.getClaims();
  if (current?.claims?.sub && !current.claims.is_anonymous) return to('/dashboard');

  let userId = current?.claims?.sub;
  if (!userId) {
    const { data, error } = await supabase.auth.signInAnonymously();
    if (error || !data.user) {
      console.error('[demo] anonymous sign-in failed', error?.message);
      return to('/login?error=demo_unavailable');
    }
    userId = data.user.id;
  }

  // is_demo is server-managed (users can't write it), so set it with the service role.
  const { data: profile, error } = await createAdminClient()
    .from('profiles')
    .update({ is_demo: true, full_name: 'Demo user', onboarded_at: new Date().toISOString() })
    .eq('id', userId)
    .select('*')
    .single();
  if (error || !profile) {
    console.error('[demo] profile setup failed', error?.message);
    return to('/login?error=demo_unavailable');
  }

  try {
    const { invoiceId } = await createSampleInvoice(supabase, profile);
    return to(`/invoices/${invoiceId}?created=1`);
  } catch (e) {
    console.error('[demo] sample invoice failed', e);
    return to('/dashboard');
  }
}
