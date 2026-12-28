import 'server-only';
import { NextResponse } from 'next/server';
import { getDb, hasDb } from './db';
import { ottawaDate } from './dashboard-data';
import { addDays } from './dashboard-shared';

// Keeps the result of every scheduled email, so the dashboard can warn when
// one failed or never ran. One Note row per job, as JSON; no table of its own.

// hour: the latest Ottawa hour the job starts in (life admin runs at 13:00 UTC,
// so 8h in winter and 9h in summer). Vercel may start a cron anywhere in its hour.
const JOBS = [
  { id: 'weekly', label: 'Weekly recap', hour: 1, sundayOnly: true },
  { id: 'life-admin', label: 'Life admin reminder', hour: 9, sundayOnly: false },
  { id: 'practices-13', label: '1pm practice reminder', hour: 13, sundayOnly: false },
  { id: 'practices-16', label: '4pm practice reminder', hour: 16, sundayOnly: false },
] as const;
export type EmailJobId = (typeof JOBS)[number]['id'];

// sent: Resend accepted it. quiet: it ran, with nothing to send.
type Result = 'sent' | 'quiet' | 'failed';
type JobRecord = { since: string; day: string; result: Result; sentAt: string | null };
export type EmailHealth = {
  lastSentAt: string | null;
  problems: { label: string; kind: 'failed' | 'missed'; day: string }[];
};

const noteId = (id: EmailJobId) => `email:${id}`;

async function record(id: EmailJobId, result: Result): Promise<void> {
  try {
    const db = getDb();
    const key = { id: noteId(id) };
    const note = await db.note.findUnique({ where: key });
    const old = note ? (JSON.parse(note.content) as JobRecord) : null;
    const now = new Date();
    const day = ottawaDate(now);
    // Vercel can fire a cron twice: a failed repeat doesn't undo a sent email.
    if (old?.day === day && old.result === 'sent' && result !== 'sent') return;
    const next: JobRecord = {
      since: old?.since ?? day,
      day,
      result,
      sentAt: result === 'sent' ? now.toISOString() : (old?.sentAt ?? null),
    };
    const content = JSON.stringify(next);
    await db.note.upsert({ where: key, create: { ...key, content }, update: { content } });
  } catch (err) {
    // The email matters more than its record: a missing record shows as missed.
    console.error('[email-jobs]', id, err instanceof Error ? err.message : err);
  }
}

// Runs a real (not dry) send and records how it went, even when it throws.
export async function trackEmail(
  id: EmailJobId,
  run: () => Promise<{ result: Result; body: object; status?: number }>
): Promise<NextResponse> {
  const out = await run().catch((err) => {
    console.error(`[${id}]`, err);
    return { result: 'failed' as const, body: { error: 'Email job failed' }, status: 500 };
  });
  await record(id, out.result);
  return NextResponse.json(out.body, { status: out.status ?? 200 });
}

// minutes: Ottawa time of day. A job is late 15 minutes after its hour ends.
export function checkEmails(records: Partial<Record<EmailJobId, JobRecord>>, today: string, minutes: number): EmailHealth {
  const all = Object.values(records);
  const since = all.map((r) => r.since).sort()[0];
  const lastSentAt = all.flatMap((r) => r.sentAt ?? []).sort().at(-1) ?? null;
  const problems: EmailHealth['problems'] = [];
  for (const job of JOBS) {
    const r = records[job.id];
    let due = minutes >= job.hour * 60 + 75 ? today : addDays(today, -1);
    if (job.sundayOnly) due = addDays(due, -new Date(`${due}T00:00:00Z`).getUTCDay());
    // Records start on the day this shipped; that day itself is only partly covered.
    if (since && due > since && (!r || r.day < due)) problems.push({ label: job.label, kind: 'missed', day: due });
    else if (r?.result === 'failed') problems.push({ label: job.label, kind: 'failed', day: r.day });
  }
  return { lastSentAt, problems };
}

export async function getEmailHealth(): Promise<EmailHealth | null> {
  if (!hasDb) return null;
  try {
    const notes = await getDb().note.findMany({ where: { id: { in: JOBS.map((j) => noteId(j.id)) } } });
    const records: Partial<Record<EmailJobId, JobRecord>> = {};
    for (const j of JOBS) {
      const note = notes.find((n) => n.id === noteId(j.id));
      if (note) records[j.id] = JSON.parse(note.content) as JobRecord;
    }
    const now = new Date();
    const [h, m] = now.toLocaleTimeString('en-GB', { timeZone: 'America/Toronto', hour: '2-digit', minute: '2-digit' }).split(':');
    return checkEmails(records, ottawaDate(now), Number(h) * 60 + Number(m));
  } catch (err) {
    console.error('[email-jobs]', err instanceof Error ? err.message : err);
    return null;
  }
}
