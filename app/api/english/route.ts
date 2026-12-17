import { timingSafeEqual } from 'node:crypto';
import { NextResponse } from 'next/server';
import { getDb, hasDb } from '@/lib/db';
import { ENGLISH_NOTE_ID, parseEnglishSummary } from '@/lib/english';

// Receives the English practice summary from the sync script on Francis's Mac.
// Protected by a shared key (ENGLISH_SYNC_KEY), sent as a Bearer token.
// Saves the summary and ticks the "English practice" check-in for each day
// with at least one answer (never unticks a day).

function authorized(req: Request): boolean {
  const key = process.env.ENGLISH_SYNC_KEY;
  const header = req.headers.get('authorization') ?? '';
  if (!key || !header.startsWith('Bearer ')) return false;
  const a = Buffer.from(header.slice(7));
  const b = Buffer.from(key);
  return a.length === b.length && timingSafeEqual(a, b);
}

export async function POST(req: Request) {
  if (!authorized(req)) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  if (!hasDb) return NextResponse.json({ error: 'No database' }, { status: 503 });

  const summary = parseEnglishSummary(await req.json().catch(() => null));
  if (!summary) return NextResponse.json({ error: 'Invalid summary' }, { status: 400 });

  const db = getDb();
  const content = JSON.stringify(summary);
  await db.note.upsert({ where: { id: ENGLISH_NOTE_ID }, create: { id: ENGLISH_NOTE_ID, content }, update: { content } });
  const { count } = await db.checkIn.createMany({
    data: summary.practiceDays.map((d) => ({ practiceId: 'english', day: new Date(`${d}T00:00:00Z`) })),
    skipDuplicates: true,
  });

  return NextResponse.json({ ok: true, checkInsAdded: count }, { headers: { 'Cache-Control': 'no-store' } });
}
