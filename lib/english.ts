import 'server-only';
import { getDb, hasDb } from '@/lib/db';

// English practice progress, pushed from Francis's Mac by
// ~/CLAUDE/english-coach/sync-dashboard.mjs (the logs only live there).
// Stored as JSON in the Note table under one fixed id; no table of its own.

export const ENGLISH_NOTE_ID = 'english-summary';

export type EnglishGameStats = {
  id: string; // 'sentences' | 'prepositions' | 'subjects' | 'questions'
  label: string;
  answers: number;
  before: number; // accuracy %, first half of answers
  now: number; // accuracy %, second half
};

export type EnglishSummary = {
  syncedAt: string; // ISO time of the sync
  totalAnswers: number;
  daysPracticed: number;
  practiceDays: string[]; // YYYY-MM-DD, local dates with at least one answer
  mistakesActive: number;
  mistakesRetired: number;
  games: EnglishGameStats[];
};

const isNum = (v: unknown) => typeof v === 'number' && Number.isFinite(v);
const isDay = (v: unknown) => typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v);

// The endpoint stores only what passes this check.
export function parseEnglishSummary(v: unknown): EnglishSummary | null {
  if (!v || typeof v !== 'object') return null;
  const s = v as Record<string, unknown>;
  if (typeof s.syncedAt !== 'string' || Number.isNaN(Date.parse(s.syncedAt))) return null;
  if (![s.totalAnswers, s.daysPracticed, s.mistakesActive, s.mistakesRetired].every(isNum)) return null;
  if (!Array.isArray(s.practiceDays) || s.practiceDays.length > 2000 || !s.practiceDays.every(isDay)) return null;
  if (!Array.isArray(s.games) || s.games.length > 10) return null;
  const games: EnglishGameStats[] = [];
  for (const g of s.games as Record<string, unknown>[]) {
    if (!g || typeof g.id !== 'string' || typeof g.label !== 'string') return null;
    if (![g.answers, g.before, g.now].every(isNum)) return null;
    games.push({
      id: g.id.slice(0, 40),
      label: g.label.slice(0, 60),
      answers: g.answers as number,
      before: g.before as number,
      now: g.now as number,
    });
  }
  return {
    syncedAt: s.syncedAt,
    totalAnswers: s.totalAnswers as number,
    daysPracticed: s.daysPracticed as number,
    practiceDays: s.practiceDays as string[],
    mistakesActive: s.mistakesActive as number,
    mistakesRetired: s.mistakesRetired as number,
    games,
  };
}

export async function getEnglish(): Promise<EnglishSummary | null> {
  if (!hasDb) return null;
  try {
    const note = await getDb().note.findUnique({ where: { id: ENGLISH_NOTE_ID } });
    return note ? parseEnglishSummary(JSON.parse(note.content)) : null;
  } catch (err) {
    console.error('[english]', err instanceof Error ? err.message : err);
    return null;
  }
}
