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

export type BoardTask = { id: string; text: string; lane: Lane; priority?: Priority; doneOn?: string };

export type DeadlineItem = {
  id: string;
  label: string;
  detail: string;
  dueDate: string; // YYYY-MM-DD
  repeatYears: number | null;
};

// Daily practices. 'english' is also ticked by the game sync (app/api/english);
// the rest are manual. Ids are stored with each check-in: rename labels, not ids.
export const PRACTICES = [
  { id: 'meditation', label: 'Meditation' },
  { id: 'english-sprint', label: 'English Sprint' },
  { id: 'english', label: 'English Games' },
  { id: 'workout', label: 'Workout' },
  { id: 'conversation', label: 'Conversation' },
  { id: 'study', label: 'Study (PM, AI)' },
  { id: 'interview', label: 'Interview Practice' },
  { id: 'job-search', label: 'Job Search' },
  { id: 'steps', label: '10,000 steps' },
  { id: 'guitar', label: 'Guitar' },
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

export type PracticeStats = { last7: boolean[]; streak: number; best: number };

export function practiceStats(days: string[], today: string): PracticeStats {
  const set = new Set(days);
  const last7 = Array.from({ length: 7 }, (_, i) => set.has(addDays(today, i - 6)));

  // Current streak: today doesn't break it until the day is over.
  let streak = 0;
  let cursor = set.has(today) ? today : addDays(today, -1);
  while (set.has(cursor)) {
    streak++;
    cursor = addDays(cursor, -1);
  }

  let best = 0;
  let run = 0;
  let prev: string | null = null;
  for (const d of [...set].sort()) {
    run = prev && addDays(prev, 1) === d ? run + 1 : 1;
    best = Math.max(best, run);
    prev = d;
  }
  return { last7, streak, best };
}
