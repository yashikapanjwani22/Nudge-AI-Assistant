import { NextResponse } from 'next/server';
import { serverEnv } from '@/lib/env';
import { safeEqual } from '@/lib/crypto';
import { processDueReminders } from '@/server/services/sender';
import { sendDueDigests } from '@/server/services/digest';
import { deleteExpiredDemoAccounts } from '@/server/services/account';

export const maxDuration = 60;

/**
 * Called hourly by .github/workflows/process-reminders.yml (Vercel Hobby crons are
 * daily-only). Safe to call any number of times, concurrently included: every step
 * claims its rows atomically, so nothing is sent twice.
 * @param {Request} request
 */
export async function POST(request) {
  const secret = serverEnv().CRON_SECRET;
  const auth = request.headers.get('authorization') ?? '';
  if (!secret || !safeEqual(auth, `Bearer ${secret}`)) {
    return NextResponse.json({ error: 'unauthorized' }, { status: 401 });
  }

  const started = Date.now();
  try {
    const reminders = await processDueReminders();
    const digest = await sendDueDigests();
    const cleanup = await deleteExpiredDemoAccounts();
    const result = { ok: true, ...reminders, ...digest, ...cleanup, ms: Date.now() - started };
    console.info('[cron] process-reminders', JSON.stringify(result));
    return NextResponse.json(result);
  } catch (e) {
    console.error('[cron] process-reminders failed', e);
    return NextResponse.json({ ok: false, error: 'processing failed' }, { status: 500 });
  }
}
