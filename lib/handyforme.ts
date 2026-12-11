import 'server-only';
import { cacheLife } from 'next/cache';

// Habit streaks from HandyFor.me, via its read-only /api/dashboard-summary
// endpoint (up to 3 habits, oldest first). The shared key lives in
// HANDYFORME_API_KEY (DASHBOARD_API_KEY on the HandyFor.me side) and never
// reaches the browser. Day counts are computed at render from streakStartedAt.

export type HabitSummary = {
  id: string;
  name: string;
  color: string | null;
  streakStartedAt: string; // ISO timestamp of the last reset
  targetDate: string | null;
  resets: number;
  bestPastDays: number;
};

async function fetchSummary(): Promise<HabitSummary[] | null> {
  const base = process.env.HANDYFORME_URL;
  const key = process.env.HANDYFORME_API_KEY;
  if (!base || !key) return null;
  const res = await fetch(`${base}/api/dashboard-summary`, {
    headers: { Authorization: `Bearer ${key}` },
    signal: AbortSignal.timeout(8000),
  });
  if (!res.ok) throw new Error(`HandyFor.me summary ${res.status}`);
  return ((await res.json()) as { habits: HabitSummary[] }).habits;
}

export async function getHabits(): Promise<HabitSummary[] | null> {
  'use cache';
  try {
    const data = await fetchSummary();
    // A reset should show up soon; failures retry sooner.
    if (data) cacheLife('minutes');
    else cacheLife('seconds');
    return data;
  } catch (err) {
    console.error('[handyforme]', err instanceof Error ? err.message : err);
    cacheLife('seconds');
    return null;
  }
}
