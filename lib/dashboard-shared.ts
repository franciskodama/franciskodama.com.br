// Types and pure helpers shared by the dashboard server code and client UI.
// Dates are plain 'YYYY-MM-DD' strings in Ottawa time, so server and browser agree.

export const TIME_ZONE = 'America/Toronto';

export type Lane = 'today' | 'week' | 'later';
export const LANES: { id: Lane; label: string }[] = [
  { id: 'today', label: 'Today' },
  { id: 'week', label: 'This week' },
  { id: 'later', label: 'Later' },
];
export const TODAY_LIMIT = 3;

export const PRIORITIES = [
  { id: 'urgent', label: 'Urgent' },
  { id: 'important', label: 'Important' },
] as const;
export type Priority = (typeof PRIORITIES)[number]['id'];

export const TASK_MAX = 200; // characters in a focus board ticket

export type BoardTask = { id: string; text: string; lane: Lane; priority?: Priority; nextStep?: string; doneOn?: string };

export type DeadlineItem = {
  id: string;
  label: string;
  detail: string;
  dueDate: string; // YYYY-MM-DD
  repeatYears: number | null;
};

// Daily practices. 'english' is also ticked by the game sync (app/api/english);
// the rest are manual. Ids are stored with each check-in: rename labels, not ids.
// perWeek is Francis's own target, in days per week (Monday to Sunday).
export const PRACTICES = [
  { id: 'meditation', label: 'Meditation', perWeek: 7, remindAt: 13 },
  { id: 'english-sprint', label: 'English Sprint', perWeek: 5, remindAt: 13 },
  { id: 'english', label: 'English Games', perWeek: 7, remindAt: 13 },
  { id: 'workout', label: 'Workout', perWeek: 5, remindAt: 13 },
  { id: 'conversation', label: 'Conversation', perWeek: 5, remindAt: 13 },
  { id: 'study', label: 'Study (PM, AI)', perWeek: 5, remindAt: 13 },
  { id: 'interview', label: 'Interview Practice', perWeek: 4, remindAt: 13 },
  { id: 'job-search', label: 'Job Search', perWeek: 5, remindAt: 16 },
  { id: 'steps', label: '10,000 steps', perWeek: 7, remindAt: 16 },
  { id: 'guitar', label: 'Guitar', perWeek: 3, remindAt: 16 },
] as const;
export type PracticeId = (typeof PRACTICES)[number]['id'];
// How far back check-ins are loaded, and can be corrected in the monthly view.
export const CHECK_IN_DAYS = 400;

export type WeatherNow = {
  condition: 'clear' | 'partly' | 'cloudy' | 'rain' | 'snow' | 'storm' | 'fog';
  summary: string;
  tempC: number;
  feelsLikeC: number;
  windKmh: number;
  windDir: string;
};

export type TodayInfo = {
  date: string; // YYYY-MM-DD
  label: string; // "Sunday, December 6"
  dayIndex: number; // 0 = Monday
  isoWeek: number;
  greeting: string;
};

export type DashboardData = {
  live: boolean; // false = no database yet, showing mock data
  today: TodayInfo;
  weather: WeatherNow | null;
  scratchpad: string;
  tasks: BoardTask[];
  deadlines: DeadlineItem[];
  checkIns: Record<string, string[]>; // practiceId -> dates done (YYYY-MM-DD)
};

// ---------- date helpers (UTC math on calendar dates) ----------

export function addDays(date: string, n: number): string {
  const d = new Date(`${date}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}

export function daysBetween(from: string, to: string): number {
  return Math.round((Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / 86_400_000);
}

export function addYears(date: string, n: number): string {
  const [y, m, d] = date.split('-').map(Number);
  const out = new Date(Date.UTC(y + n, m - 1, d));
  // Feb 29 + 1 year rolls to Mar 1; pull it back to Feb 28.
  if (out.getUTCMonth() !== m - 1) out.setUTCDate(0);
  return out.toISOString().slice(0, 10);
}

export function formatDate(date: string): string {
  return new Date(`${date}T00:00:00Z`).toLocaleDateString('en-CA', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    timeZone: 'UTC',
  });
}

export function shortDay(date: string): string {
  return new Date(`${date}T00:00:00Z`).toLocaleDateString('en-CA', { weekday: 'short', timeZone: 'UTC' });
}

// ---------- practice stats ----------

// Streaks count days in a row for daily practices, and weeks on target in a
// row for the others, so a rest day doesn't break them.
export type PracticeStats = { last7: boolean[]; streak: number; best: number; unit: 'day' | 'week'; thisWeek: number };

export function mondayOf(day: string): string {
  return addDays(day, -((new Date(`${day}T00:00:00Z`).getUTCDay() + 6) % 7));
}

const doneInWeek = (done: Set<string>, monday: string) =>
  Array.from({ length: 7 }, (_, i) => addDays(monday, i)).filter((d) => done.has(d)).length;

// Practices to remind about at 13h or 16h Ottawa time; 16h repeats whatever is
// still open from 13h. Daily practices count every day. The others only when
// there is no rest day to spare, and they keep going once the weekly target is
// out of reach: the push is to do as much as possible that week.
export function practicesToRemind(checkIns: Record<string, string[]>, today: string, hour: number) {
  const monday = mondayOf(today);
  const daysLeft = 7 - daysBetween(monday, today); // today included
  return PRACTICES.flatMap((p) => {
    const done = new Set(checkIns[p.id] ?? []);
    const thisWeek = doneInWeek(done, monday);
    const due = p.perWeek >= 7 || p.perWeek - thisWeek >= daysLeft;
    return p.remindAt <= hour && !done.has(today) && due ? [{ id: p.id, label: p.label, perWeek: p.perWeek, thisWeek }] : [];
  });
}

// Runs of consecutive dates, `step` days apart. The current run may end at
// `now` or one step before it: the day or week in progress doesn't break it.
function runs(dates: string[], now: string, step: number): { streak: number; best: number } {
  const set = new Set(dates);
  let streak = 0;
  for (let c = set.has(now) ? now : addDays(now, -step); set.has(c); c = addDays(c, -step)) streak++;
  let best = 0;
  let run = 0;
  let prev: string | null = null;
  for (const d of [...set].sort()) {
    run = prev && addDays(prev, step) === d ? run + 1 : 1;
    best = Math.max(best, run);
    prev = d;
  }
  return { streak, best };
}

export function practiceStats(days: string[], today: string, perWeek: number): PracticeStats {
  const done = new Set(days);
  const last7 = Array.from({ length: 7 }, (_, i) => done.has(addDays(today, i - 6)));
  const thisWeek = doneInWeek(done, mondayOf(today));
  if (perWeek >= 7) return { last7, thisWeek, unit: 'day', ...runs(days, today, 1) };
  const onTarget = [...new Set(days.map(mondayOf))].filter((m) => doneInWeek(done, m) >= perWeek);
  return { last7, thisWeek, unit: 'week', ...runs(onTarget, mondayOf(today), 7) };
}

// How one month went against the weekly target. A week belongs to the month
// its Sunday falls in. It counts once it is over, or as soon as it is on
// target; the week a practice started in counts only if it was on target.
export function monthRating(days: string[], month: string, today: string, perWeek: number) {
  const done = new Set(days);
  const start = [...done].sort()[0];
  let weeks = 0;
  let onTarget = 0;
  let kept = 0;
  if (start) {
    for (let sunday = addDays(mondayOf(`${month}-01`), 6); sunday.startsWith(month); sunday = addDays(sunday, 7)) {
      const monday = addDays(sunday, -6);
      const n = doneInWeek(done, monday);
      if (n < perWeek && (monday < start || sunday >= today)) continue;
      weeks++;
      if (n >= perWeek) onTarget++;
      kept += Math.min(n, perWeek);
    }
  }
  return { weeks, onTarget, percent: weeks ? Math.round((kept / (weeks * perWeek)) * 100) : null };
}
