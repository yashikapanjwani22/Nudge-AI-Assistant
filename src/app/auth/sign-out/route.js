import { NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';

/** POST-only sign-out (a GET would let any link log users out). */
export async function POST(request) {
  const supabase = await createClient();
  await supabase.auth.signOut();
  return NextResponse.redirect(new URL('/', request.url), { status: 303 });
}
