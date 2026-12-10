import 'server-only';
import { cacheLife } from 'next/cache';

// This month's spending from Monkey Business, via its read-only /api/summary
// endpoint. The shared key lives in MONKEY_BUSINESS_API_KEY (DASHBOARD_API_KEY
// on the Monkey Business side) and never reaches the browser.

export type SpendingSummary = {
  year: number;
  month: number; // 1-12
  spent: number;
  budget: number;
  top: { category: string; amount: number }[];
  lastTransactionDate: string | null; // YYYY-MM-DD, latest imported transaction
};

async function fetchSummary(): Promise<SpendingSummary | null> {
  const base = process.env.MONKEY_BUSINESS_URL;
  const key = process.env.MONKEY_BUSINESS_API_KEY;
  if (!base || !key) return null;
  const res = await fetch(`${base}/api/summary`, {
    headers: { Authorization: `Bearer ${key}` },
    signal: AbortSignal.timeout(8000),
  });
  if (!res.ok) throw new Error(`Monkey Business summary ${res.status}`);
  return (await res.json()) as SpendingSummary;
}

export async function getSpending(): Promise<SpendingSummary | null> {
  'use cache';
  try {
    const data = await fetchSummary();
    // Spending changes a few times a day; failures retry sooner.
    if (data) cacheLife('minutes');
    else cacheLife('seconds');
    return data;
  } catch (err) {
    console.error('[monkey-business]', err instanceof Error ? err.message : err);
    cacheLife('seconds');
    return null;
  }
}
