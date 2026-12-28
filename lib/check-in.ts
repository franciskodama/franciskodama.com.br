import 'server-only';
import { createHmac, timingSafeEqual } from 'node:crypto';
import { getDb } from './db';
import { ottawaDate, toDbDate } from './dashboard-data';
import { addDays, PRACTICES } from './dashboard-shared';
import { SITE } from './email';

// Check-ins from the dashboard and from the "Done" links in the reminder
// emails. A link is signed for one practice on one day, so it works without a
// login and can change nothing else. It stops working after the next day.

const keyOf = (practiceId: string, day: string) => ({ practiceId, day: toDbDate(day) });

export async function isCheckedIn(practiceId: string, day: string): Promise<boolean> {
  return Boolean(await getDb().checkIn.findUnique({ where: { practiceId_day: keyOf(practiceId, day) } }));
}

export async function saveCheckIn(practiceId: string, day: string, done: boolean): Promise<void> {
  const key = keyOf(practiceId, day);
  const db = getDb();
  if (done) {
    await db.checkIn.upsert({ where: { practiceId_day: key }, create: key, update: {} });
  } else {
    await db.checkIn.deleteMany({ where: key });
  }
}

// The "check-in:" prefix keeps these signatures apart from any other use of the secret.
function sign(practiceId: string, day: string): string {
  const secret = process.env.CRON_SECRET;
  if (!secret) throw new Error('CRON_SECRET is not set');
  return createHmac('sha256', secret).update(`check-in:${practiceId}:${day}`).digest('base64url');
}

export function checkInPath(practiceId: string, day: string): string {
  return `/check-in?${new URLSearchParams({ p: practiceId, d: day, s: sign(practiceId, day) })}`;
}

export const checkInUrl = (practiceId: string, day: string) => `${SITE}${checkInPath(practiceId, day)}`;

export type CheckInLink = { status: 'ok' | 'expired'; id: string; label: string; day: string } | { status: 'invalid' };

export function readCheckInLink(params: { get(name: string): unknown }): CheckInLink {
  const [id, day, sig] = ['p', 'd', 's'].map((k) => String(params.get(k) ?? ''));
  const practice = PRACTICES.find((p) => p.id === id);
  if (!practice || !/^\d{4}-\d{2}-\d{2}$/.test(day)) return { status: 'invalid' };
  const given = Buffer.from(sig);
  const expected = Buffer.from(sign(id, day));
  if (given.length !== expected.length || !timingSafeEqual(given, expected)) return { status: 'invalid' };
  const today = ottawaDate();
  const status = day === today || day === addDays(today, -1) ? 'ok' : 'expired';
  return { status, id, label: practice.label, day };
}
