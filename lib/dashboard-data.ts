import 'server-only';
import { getDb, hasDb } from './db';
import { getWeather } from './weather';
import {
  CHECK_IN_DAYS,
  PRACTICES,
  TIME_ZONE,
  addDays,
  shortDay,
  type BoardTask,
  type DashboardData,
  type DeadlineItem,
  type Lane,
  type Priority,
  type TodayInfo,
} from './dashboard-shared';
import { boardTasks, deadlines as mockDeadlines, practices as mockPractices } from '@/components/dashboard/mockData';

export function ottawaDate(d: Date = new Date()): string {
  return d.toLocaleDateString('en-CA', { timeZone: TIME_ZONE }); // YYYY-MM-DD
}

export const toDbDate = (date: string) => new Date(`${date}T00:00:00Z`);
export const fromDbDate = (d: Date) => d.toISOString().slice(0, 10);

function isoWeek(date: string): number {
  const d = new Date(`${date}T00:00:00Z`);
  const day = (d.getUTCDay() + 6) % 7;
  d.setUTCDate(d.getUTCDate() - day + 3); // Thursday of this week
  const firstThursday = new Date(Date.UTC(d.getUTCFullYear(), 0, 4));
  return 1 + Math.round((d.getTime() - firstThursday.getTime()) / (7 * 86_400_000));
}

export function getToday(now: Date = new Date()): TodayInfo {
  const date = ottawaDate(now);
  const hour = Number(now.toLocaleString('en-CA', { timeZone: TIME_ZONE, hour: 'numeric', hourCycle: 'h23' }));
  const dayIndex = (new Date(`${date}T00:00:00Z`).getUTCDay() + 6) % 7;
  return {
    date,
    label: new Date(`${date}T00:00:00Z`).toLocaleDateString('en-CA', {
      weekday: 'long',
      month: 'long',
      day: 'numeric',
      timeZone: 'UTC',
    }),
    dayIndex,
    isoWeek: isoWeek(date),
    greeting: hour < 5 ? 'Good night' : hour < 12 ? 'Good morning' : hour < 18 ? 'Good afternoon' : 'Good evening',
  };
}

// Same shape as the real data, built from mockData, for when no database is set.
function mockData(today: TodayInfo): Omit<DashboardData, 'weather'> {
  const checkIns: Record<string, string[]> = {};
  for (const p of mockPractices) {
    checkIns[p.id] = p.last7.flatMap((done, i) => (done ? [addDays(today.date, i - 6)] : []));
  }
  return {
    live: false,
    today,
    scratchpad: '',
    tasks: boardTasks.map((t) => ({ id: t.id, text: t.text, lane: t.lane, doneOn: t.done ? t.doneOn : undefined })),
    deadlines: mockDeadlines.map((d, i) => ({
      id: `d${i}`,
      label: d.label,
      detail: d.detail,
      dueDate: addDays(today.date, d.daysLeft),
      repeatYears: null,
    })),
    checkIns,
  };
}

export async function getDashboardData(): Promise<DashboardData> {
  const today = getToday();
  const weatherPromise = getWeather();
  if (!hasDb) return { ...mockData(today), weather: await weatherPromise };

  const db = getDb();
  const monday = addDays(today.date, -today.dayIndex);
  const [weather, note, tasks, deadlines, checkIns] = await Promise.all([
    weatherPromise,
    db.note.findUnique({ where: { id: 'scratchpad' } }),
    // Open tasks, plus tasks done recently (filtered to this week below, in Ottawa time).
    db.task.findMany({
      where: { OR: [{ doneAt: null }, { doneAt: { gte: new Date(Date.now() - 8 * 86_400_000) } }] },
      orderBy: { movedAt: 'asc' },
    }),
    db.deadline.findMany({ orderBy: { dueDate: 'asc' } }),
    db.checkIn.findMany({
      where: { day: { gte: toDbDate(addDays(today.date, -CHECK_IN_DAYS)) } },
      select: { practiceId: true, day: true },
    }),
  ]);

  const board: BoardTask[] = [];
  for (const t of tasks) {
    const priority = (t.priority ?? undefined) as Priority | undefined;
    const nextStep = t.nextStep ?? undefined;
    if (t.doneAt) {
      const doneDate = ottawaDate(t.doneAt);
      if (doneDate < monday) continue;
      board.push({ id: t.id, text: t.text, lane: t.lane as Lane, priority, nextStep, doneOn: shortDay(doneDate) });
    } else {
      board.push({ id: t.id, text: t.text, lane: t.lane as Lane, priority, nextStep });
    }
  }

  const byPractice: Record<string, string[]> = Object.fromEntries(PRACTICES.map((p) => [p.id, []]));
  for (const c of checkIns) byPractice[c.practiceId]?.push(fromDbDate(c.day));

  const items: DeadlineItem[] = deadlines.map((d) => ({
    id: d.id,
    label: d.label,
    detail: d.detail,
    dueDate: fromDbDate(d.dueDate),
    repeatYears: d.repeatYears,
  }));

  return {
    live: true,
    today,
    weather,
    scratchpad: note?.content ?? '',
    tasks: board,
    deadlines: items,
    checkIns: byPractice,
  };
}
