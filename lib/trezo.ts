import 'server-only';
import { cacheLife } from 'next/cache';

// Net worth from Trezo, via its read-only /api/dashboard-summary endpoint, which
// reads the weekly snapshots Trezo's cron saves every Sunday. The shared key
// lives in TREZO_API_KEY (DASHBOARD_API_KEY on the Trezo side) and never
// reaches the browser.

export type NetWorthSummary = {
  currency: string;
  asOf: string; // YYYY-MM-DD, date of the latest snapshot
  value: number;
  changeMonth: number; // since the last snapshot of the previous month
  changeMonthPct: number;
  history: { month: string; value: number }[]; // last 12 months, oldest first
};

async function fetchSummary(): Promise<NetWorthSummary | null> {
  const base = process.env.TREZO_URL;
  const key = process.env.TREZO_API_KEY;
  if (!base || !key) return null;
  const res = await fetch(`${base}/api/dashboard-summary`, {
    headers: { Authorization: `Bearer ${key}` },
    signal: AbortSignal.timeout(8000),
  });
  if (!res.ok) throw new Error(`Trezo summary ${res.status}`);
  return (await res.json()) as NetWorthSummary;
}

export async function getNetWorth(): Promise<NetWorthSummary | null> {
  'use cache';
  try {
    const data = await fetchSummary();
    // Snapshots change once a week; failures retry sooner.
    if (data) cacheLife('hours');
    else cacheLife('seconds');
    return data;
  } catch (err) {
    console.error('[trezo]', err instanceof Error ? err.message : err);
    cacheLife('seconds');
    return null;
  }
}
