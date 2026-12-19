import 'server-only';
import { cacheLife, cacheTag } from 'next/cache';

// Dead man's switch status from Monkey Mori, via its /api/dashboard-summary
// endpoint: GET reads the status, POST checks in (same effect as the emailed
// check-in link). The shared key lives in MONKEY_MORI_API_KEY
// (DASHBOARD_API_KEY on the Monkey Mori side) and never reaches the browser.

export type MoriSummary = {
  status: 'ACTIVE' | 'REMINDER_1' | 'REMINDER_2' | 'REMINDER_3' | 'TRIGGERED';
  lastCheckInAt: string | null; // ISO timestamp
  reminderAtDay: number;
  triggerAtDay: number;
  remindersFailing?: boolean; // status lags the day count: reminder emails are not going out
  lastCronRun?: { at: string; ok: boolean; failed: number } | null; // daily job, 00:00 UTC
};

export const MORI_TAG = 'monkey-mori';

async function call(method: 'GET' | 'POST'): Promise<MoriSummary | null> {
  const base = process.env.MONKEY_MORI_URL;
  const key = process.env.MONKEY_MORI_API_KEY;
  if (!base || !key) return null;
  const res = await fetch(`${base}/api/dashboard-summary`, {
    method,
    headers: { Authorization: `Bearer ${key}` },
    cache: 'no-store',
    signal: AbortSignal.timeout(8000),
  });
  if (!res.ok) throw new Error(`Monkey Mori ${method} ${res.status}`);
  return (await res.json()) as MoriSummary;
}

export async function getMori(): Promise<MoriSummary | null> {
  'use cache';
  cacheTag(MORI_TAG);
  try {
    const data = await call('GET');
    // Status only changes on check-in (which clears this tag) or the daily cron.
    if (data) cacheLife('minutes');
    else cacheLife('seconds');
    return data;
  } catch (err) {
    console.error('[monkey-mori]', err instanceof Error ? err.message : err);
    cacheLife('seconds');
    return null;
  }
}

// Not cached: a write. Callers must check the admin first.
export async function postMoriCheckIn(): Promise<MoriSummary | null> {
  return call('POST');
}
