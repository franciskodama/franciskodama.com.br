import 'server-only';
import { getDb } from './db';
import { getToday, ottawaDate } from './dashboard-data';
import { shortDay } from './dashboard-shared';

// Sunday email: the tasks checked on the focus board in the 7 days before
// it is sent (the "Done this week" card, plus anything done on the previous
// Sunday after the last email), grouped by the day they were done.

export type DoneDay = { date: string; label: string; tasks: string[] };

export async function getDoneThisWeek(now: Date = new Date()) {
  const today = getToday(now);
  const since = new Date(now.getTime() - 7 * 86_400_000);
  const tasks = await getDb().task.findMany({
    where: { doneAt: { gte: since, lte: now } },
    orderBy: { doneAt: 'asc' },
  });

  const days = new Map<string, DoneDay>();
  for (const t of tasks) {
    const date = ottawaDate(t.doneAt!);
    const day = days.get(date) ?? { date, label: `${shortDay(date)} ${fmt(date)}`, tasks: [] };
    day.tasks.push(t.text);
    days.set(date, day);
  }
  return { week: today.isoWeek, from: ottawaDate(since), to: today.date, days: [...days.values()] };
}

const esc = (s: string) =>
  s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

export function renderDoneEmail(week: number, from: string, to: string, days: DoneDay[]) {
  const total = days.reduce((n, d) => n + d.tasks.length, 0);
  const subject = `Week ${week}: ${total} ${total === 1 ? 'task' : 'tasks'} done`;
  const range = `${fmt(from)} to ${fmt(to)}`;

  const text = [
    `Done this week (week ${week}, ${range})`,
    '',
    ...(total === 0
      ? ['No tasks checked on the focus board this week.']
      : days.flatMap((d) => [`${d.label}`, ...d.tasks.map((t) => `  - ${t}`), ''])),
  ].join('\n');

  const body =
    total === 0
      ? `<p style="color:#71717a">No tasks checked on the focus board this week.</p>`
      : days
          .map(
            (d) => `
      <p style="margin:16px 0 4px;font-weight:bold;color:#18181b">${esc(d.label)}</p>
      <ul style="margin:0;padding-left:18px;color:#27272a">${d.tasks.map((t) => `<li style="margin:2px 0">${esc(t)}</li>`).join('')}</ul>`
          )
          .join('');

  const html = `<div style="font-family:ui-monospace,Menlo,monospace;font-size:13px;line-height:1.5;max-width:560px">
      <p style="margin:0;color:#71717a;text-transform:uppercase;letter-spacing:.05em;font-size:11px">Mission Control · week ${week}</p>
      <h1 style="margin:4px 0 2px;font-size:18px;color:#000">${total} ${total === 1 ? 'task' : 'tasks'} done</h1>
      <p style="margin:0;color:#71717a">${esc(range)}</p>
      ${body}
    </div>`;

  return { subject, text, html };
}

function fmt(date: string) {
  return new Date(`${date}T00:00:00Z`).toLocaleDateString('en-CA', { month: 'short', day: 'numeric', timeZone: 'UTC' });
}
