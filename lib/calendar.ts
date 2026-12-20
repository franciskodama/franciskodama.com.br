import 'server-only';
import { cacheLife } from 'next/cache';
import ical from 'node-ical';
import { getAccessToken, readServiceAccount } from '@/lib/google-service-account';
import { addDays } from '@/lib/dashboard-shared';
import { getToday } from '@/lib/dashboard-data';

// This week's events (Monday to Sunday, Ottawa time) from three sources:
//   - main calendar (GOOGLE_CALENDAR_ID), read with the dashboard's service
//     account, which it must be shared with ("See all event details"). Only
//     events colored Tomato are shown.
//   - THINGS TO DO (GOOGLE_TODO_CALENDAR_ID), shared the same way; all its
//     events are shown.
//   - InFluency_Academy, read from its secret iCal address (INFLUENCY_ICS_URL),
//     since that calendar is shared with Francis and he can't share it further.
//     Only sessions whose title or description names a host keyword are shown.
// Neither the key nor the iCal address reaches the browser.

const TIME_ZONE = 'America/Toronto';
const SCOPE = 'https://www.googleapis.com/auth/calendar.readonly';
const TOMATO = '11'; // Google Calendar event colorId for Tomato
const HOSTS = ['Silvia', 'Pnina', 'Monico', 'Hanna'];

export type CalendarItem = {
  date: string; // YYYY-MM-DD, Ottawa
  time: string; // HH:MM, Ottawa; '' for all-day
  title: string;
  kind: 'tomato' | 'influency' | 'todo';
  host?: string;
};

export type CalendarWeek = {
  weekStart: string; // Monday, YYYY-MM-DD
  events: CalendarItem[];
  sources: { main: boolean; todo: boolean; influency: boolean }; // which sources answered
};

// Offset like "-05:00" for Ottawa on a given date (handles DST).
function torontoOffset(date: string): string {
  const name = new Intl.DateTimeFormat('en-US', { timeZone: TIME_ZONE, timeZoneName: 'longOffset' })
    .formatToParts(new Date(`${date}T12:00:00Z`))
    .find((p) => p.type === 'timeZoneName')?.value;
  const m = name?.match(/GMT([+-]\d{2}:\d{2})/);
  return m ? m[1] : '-05:00';
}
const torontoMidnight = (date: string) => new Date(`${date}T00:00:00${torontoOffset(date)}`);

function ottawaParts(d: Date): { date: string; time: string } {
  const date = d.toLocaleDateString('en-CA', { timeZone: TIME_ZONE });
  const time = d.toLocaleTimeString('en-GB', { timeZone: TIME_ZONE, hour: '2-digit', minute: '2-digit', hourCycle: 'h23' });
  return { date, time };
}

type GoogleEvent = {
  summary?: string;
  colorId?: string;
  status?: string;
  start?: { dateTime?: string; date?: string };
};

// Events from one Google calendar the service account can read. `keep` picks
// which events to show; `kind` is how the card colors them.
async function googleEvents(
  calendarId: string | undefined,
  from: Date,
  to: Date,
  kind: 'tomato' | 'todo',
  keep: (e: GoogleEvent) => boolean
): Promise<CalendarItem[] | null> {
  const sa = readServiceAccount();
  if (!calendarId || !sa) return null;
  const token = await getAccessToken(sa, SCOPE);
  const params = new URLSearchParams({
    timeMin: from.toISOString(),
    timeMax: to.toISOString(),
    singleEvents: 'true',
    orderBy: 'startTime',
    maxResults: '250',
    fields: 'items(summary,colorId,status,start)',
  });
  const res = await fetch(
    `https://www.googleapis.com/calendar/v3/calendars/${encodeURIComponent(calendarId)}/events?${params}`,
    { headers: { Authorization: `Bearer ${token}` }, signal: AbortSignal.timeout(8000) }
  );
  if (!res.ok) throw new Error(`Calendar API ${res.status}`);
  const { items = [] } = (await res.json()) as { items?: GoogleEvent[] };
  return items
    .filter((e) => e.status !== 'cancelled' && keep(e))
    .map((e) => {
      const title = e.summary ?? '(no title)';
      if (e.start?.date) return { date: e.start.date, time: '', title, kind };
      const { date, time } = ottawaParts(new Date(e.start?.dateTime ?? 0));
      return { date, time, title, kind };
    });
}

const text = (v: unknown): string =>
  typeof v === 'string' ? v : v && typeof v === 'object' && 'val' in v ? String((v as { val: unknown }).val) : '';

async function influencyEvents(from: Date, to: Date): Promise<CalendarItem[] | null> {
  // Google shows subscribed feeds as webcal://, which is plain HTTPS.
  const url = process.env.INFLUENCY_ICS_URL?.replace(/^webcal:/, 'https:');
  if (!url) return null;
  const res = await fetch(url, { signal: AbortSignal.timeout(8000) });
  if (!res.ok) throw new Error(`InFluency iCal ${res.status}`);
  const parsed = ical.sync.parseICS(await res.text());

  const out: CalendarItem[] = [];
  for (const item of Object.values(parsed)) {
    if (!item || item.type !== 'VEVENT') continue;
    for (const inst of ical.expandRecurringEvent(item, { from, to })) {
      const title = text(inst.summary);
      const haystack = `${title} ${text(inst.event?.description)}`;
      const host = HOSTS.find((h) => new RegExp(`\\b${h}\\b`, 'i').test(haystack));
      if (!host || inst.start >= to || inst.start < from) continue;
      const { date, time } = inst.isFullDay
        ? { date: inst.start.toISOString().slice(0, 10), time: '' }
        : ottawaParts(inst.start);
      out.push({ date, time, title, kind: 'influency', host });
    }
  }
  return out;
}

async function fetchWeek(): Promise<CalendarWeek> {
  const today = getToday();
  const weekStart = addDays(today.date, -today.dayIndex);
  const from = torontoMidnight(weekStart);
  const to = torontoMidnight(addDays(weekStart, 7));

  const settle = async (p: Promise<CalendarItem[] | null>, label: string) => {
    try {
      return await p;
    } catch (err) {
      console.error(`[calendar:${label}]`, err instanceof Error ? err.message : err);
      return null;
    }
  };
  const [main, todo, influency] = await Promise.all([
    settle(googleEvents(process.env.GOOGLE_CALENDAR_ID, from, to, 'tomato', (e) => e.colorId === TOMATO), 'main'),
    settle(googleEvents(process.env.GOOGLE_TODO_CALENDAR_ID, from, to, 'todo', () => true), 'todo'),
    settle(influencyEvents(from, to), 'influency'),
  ]);

  const events = [...(main ?? []), ...(todo ?? []), ...(influency ?? [])].sort((a, b) =>
    `${a.date} ${a.time || '00:00'}`.localeCompare(`${b.date} ${b.time || '00:00'}`)
  );
  return { weekStart, events, sources: { main: main !== null, todo: todo !== null, influency: influency !== null } };
}

export async function getCalendarWeek(): Promise<CalendarWeek | null> {
  'use cache';
  const week = await fetchWeek();
  const { main, todo, influency } = week.sources;
  const anySource = main || todo || influency;
  // Events change during the day; a missing source retries sooner.
  if (main && todo && influency) cacheLife('minutes');
  else cacheLife('seconds');
  return anySource ? week : null;
}
