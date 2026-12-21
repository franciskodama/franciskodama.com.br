import 'server-only';
import { getDb } from './db';
import { getToday, ottawaDate } from './dashboard-data';
import { addDays } from './dashboard-shared';

// Sunday email: the tasks checked on the focus board in the 7 days before
// it is sent (the "Done this week" card, plus anything done on the previous
// Sunday after the last email), grouped by day and by [TAG], plus what is
// still open on the board. Layout follows the fk brand (ink, paper, one red).

const SITE = 'https://www.franciskodama.com.br';

export type DoneTask = { tag: string | null; text: string };
export type DoneDay = { date: string; tasks: DoneTask[] };
export type OpenTask = { lane: string } & DoneTask;
export type WeekReport = { week: number; from: string; to: string; days: DoneDay[]; open: OpenTask[] };

// "[CLAUDE] Create card" → tag "Claude", text "Create card".
export function splitTag(raw: string): DoneTask {
  const m = raw.match(/^\s*\[([^\]]{1,30})\]\s*(.*)$/);
  if (!m) return { tag: null, text: raw.trim() };
  const tag = m[1].trim().toLowerCase().replace(/\b\w/g, (c) => c.toUpperCase());
  return { tag, text: m[2].trim() || raw.trim() };
}

export async function getWeekReport(now: Date = new Date()): Promise<WeekReport> {
  const today = getToday(now);
  const since = new Date(now.getTime() - 7 * 86_400_000);
  const from = ottawaDate(since);
  const db = getDb();
  const [done, open] = await Promise.all([
    db.task.findMany({ where: { doneAt: { gte: since, lte: now } }, orderBy: { doneAt: 'asc' } }),
    db.task.findMany({ where: { doneAt: null }, orderBy: { movedAt: 'asc' } }),
  ]);

  const byDate = new Map<string, DoneTask[]>();
  for (const t of done) {
    const date = ottawaDate(t.doneAt!);
    byDate.set(date, [...(byDate.get(date) ?? []), splitTag(t.text)]);
  }

  // Every date in the window, so quiet days show too. The first and last
  // dates are partial (the email goes out at 1am), so they only show when
  // something was done on them.
  const days: DoneDay[] = [];
  for (let d = from; d <= today.date; d = addDays(d, 1)) days.push({ date: d, tasks: byDate.get(d) ?? [] });
  if (days.length > 1 && days[0].tasks.length === 0) days.shift();
  if (days.length > 1 && days[days.length - 1].tasks.length === 0) days.pop();

  const laneOrder = ['today', 'week', 'later'];
  const openTasks = open
    .map((t) => ({ lane: t.lane, ...splitTag(t.text) }))
    .sort((a, b) => laneOrder.indexOf(a.lane) - laneOrder.indexOf(b.lane));

  return { week: today.isoWeek, from, to: today.date, days, open: openTasks };
}

// ---------- rendering ----------

const esc = (s: string) =>
  s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

const fmt = (date: string) =>
  new Date(`${date}T00:00:00Z`).toLocaleDateString('en-CA', { month: 'short', day: 'numeric', timeZone: 'UTC' });
const weekday = (date: string) =>
  new Date(`${date}T00:00:00Z`).toLocaleDateString('en-CA', { weekday: 'short', timeZone: 'UTC' });

const LANE_LABEL: Record<string, string> = { today: 'Today', week: 'This week', later: 'Later' };

const FONT = 'Montserrat,Helvetica,Arial,sans-serif';
const INK = '#1C1C1C';
const RED = '#ED1C24';
const MUTED = '#777777';
const LINE = '#EAEAEA';
const label = `font-size:10px;letter-spacing:.25em;text-transform:uppercase;color:${MUTED};`;

function chip(tag: string, dark: boolean) {
  const colors = dark ? `background:${INK};color:#FFFFFF;` : `background:${LINE};color:${INK};`;
  return `<span style="display:inline-block;font-size:9px;font-weight:800;letter-spacing:.12em;padding:2px 6px;${colors}margin-right:8px;">${esc(tag.toUpperCase())}</span>`;
}

export function renderWeekEmail(r: WeekReport) {
  const all = r.days.flatMap((d) => d.tasks);
  const total = all.length;
  const activeDays = r.days.filter((d) => d.tasks.length > 0).length;
  const best = r.days.reduce<DoneDay | null>((b, d) => (d.tasks.length > (b?.tasks.length ?? 0) ? d : b), null);
  const range = `${fmt(r.from)} to ${fmt(r.to)}`;
  const word = total === 1 ? 'task' : 'tasks';
  const subject = `Week ${r.week}: ${total} ${word} done`;

  // Tag counts, biggest first; untagged tasks count as "Other".
  const tagCounts = new Map<string, number>();
  for (const t of all) tagCounts.set(t.tag ?? 'Other', (tagCounts.get(t.tag ?? 'Other') ?? 0) + 1);
  const tags = [...tagCounts.entries()].sort((a, b) => b[1] - a[1]);
  // The most used tag gets the dark chip; the rest are light.
  const topTag = tags[0]?.[0];

  // ---- plain text ----
  const text = [
    `MISSION CONTROL · WEEK ${r.week} · ${range}`,
    `${total} ${word} done.`,
    '',
    ...(total === 0
      ? ['No tasks checked on the focus board this week.', '']
      : r.days.flatMap((d) => [
          `${weekday(d.date).toUpperCase()} ${fmt(d.date)}`,
          ...(d.tasks.length ? d.tasks.map((t) => `  - ${t.tag ? `[${t.tag}] ` : ''}${t.text}`) : ['  Rest day']),
          '',
        ])),
    ...(r.open.length ? [`STILL ON THE BOARD (${r.open.length})`, ...r.open.map((t) => `  ${LANE_LABEL[t.lane] ?? t.lane}: ${t.tag ? `[${t.tag}] ` : ''}${t.text}`), ''] : []),
    `Plan next week: ${SITE}/dashboard`,
  ].join('\n');

  // ---- html ----
  const stat = (value: string, caption: string, first = false) => `
          <td width="33%" style="padding:24px 0;${first ? '' : `border-left:1px solid ${LINE};padding-left:20px;`}">
            <div style="font-size:28px;font-weight:800;">${value}</div>
            <div style="font-size:10px;letter-spacing:.2em;text-transform:uppercase;color:${MUTED};margin-top:2px;">${caption}</div>
          </td>`;

  const stats =
    total === 0
      ? ''
      : `
      <tr><td style="padding:0 40px;">
        <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="border-bottom:1px solid ${LINE};"><tr>
          ${stat(String(total), `${word} done`, true)}
          ${stat(`${activeDays}<span style="font-size:16px;color:${MUTED};font-weight:600;">/${r.days.length}</span>`, 'Active days')}
          ${stat(best ? weekday(best.date) : '·', best ? `Best day · ${best.tasks.length}` : 'Best day')}
        </tr></table>
      </td></tr>`;

  const areas =
    tags.length < 2
      ? ''
      : `
      <tr><td style="padding:28px 40px 4px;">
        <div style="${label}margin-bottom:12px;">By area</div>
        <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="font-size:12px;">
          ${tags
            .map(
              ([tag, n]) => `<tr>
            <td width="90" style="padding:4px 0;font-weight:600;">${esc(tag)}</td>
            <td style="padding:4px 12px 4px 0;"><div style="height:6px;width:100%;background:${LINE};"><div style="height:6px;width:${Math.max(4, Math.round((n / total) * 100))}%;background:${INK};"></div></div></td>
            <td width="20" align="right" style="padding:4px 0;color:${MUTED};">${n}</td>
          </tr>`
            )
            .join('')}
        </table>
      </td></tr>`;

  const dayRows = r.days
    .map((d, i) => {
      const last = i === r.days.length - 1 ? `border-bottom:1px solid ${LINE};` : '';
      const cell = `valign="top" style="padding:14px 0;border-top:1px solid ${LINE};${last}`;
      const isBest = best && d.date === best.date && total > 1;
      const dayLabel = `<div style="font-size:12px;font-weight:800;letter-spacing:.1em;">${weekday(d.date).toUpperCase()}${isBest ? ` <span style="color:${RED};">●</span>` : ''}</div><div style="font-size:11px;${d.tasks.length ? `color:${MUTED};` : ''}">${fmt(d.date)}</div>`;
      if (!d.tasks.length) {
        return `<tr><td width="72" ${cell}color:#B5B5B5;">${dayLabel}</td><td ${cell}color:#B5B5B5;font-size:12px;">Rest day</td></tr>`;
      }
      const tasks = d.tasks
        .map(
          (t, j) =>
            `<div style="padding:${j ? '6px' : '2px'} 0 2px;">${t.tag ? chip(t.tag, t.tag === topTag) : ''}${esc(t.text)}</div>`
        )
        .join('');
      return `<tr><td width="72" ${cell}">${dayLabel}</td><td ${cell}">${tasks}</td></tr>`;
    })
    .join('');

  const dayByDay =
    total === 0
      ? `
      <tr><td style="padding:32px 40px 8px;font-size:14px;line-height:1.5;color:${MUTED};">
        No tasks checked on the focus board this week. A quiet week counts too.
      </td></tr>`
      : `
      <tr><td style="padding:28px 40px 8px;">
        <div style="${label}margin-bottom:4px;">Day by day</div>
        <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="font-size:13px;line-height:1.45;">${dayRows}</table>
      </td></tr>`;

  const openList = r.open.slice(0, 8);
  const stillOpen = !r.open.length
    ? ''
    : `
      <tr><td style="padding:28px 40px 8px;">
        <div style="${label}margin-bottom:10px;">Still on the board · ${r.open.length}</div>
        <div style="font-size:13px;line-height:1.7;color:#3E3D3D;">
          ${openList
            .map(
              (t) =>
                `<span style="${t.lane === 'today' ? `color:${RED};font-weight:800;` : `color:${MUTED};font-weight:600;`}">${LANE_LABEL[t.lane] ?? esc(t.lane)}</span>&nbsp; ${t.tag ? chip(t.tag, false) : ''}${esc(t.text)}`
            )
            .join('<br>')}${r.open.length > openList.length ? `<br><span style="color:${MUTED};">and ${r.open.length - openList.length} more</span>` : ''}
        </div>
      </td></tr>`;

  const html = `<!DOCTYPE html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>${esc(subject)}</title></head>
<body style="margin:0;padding:0;background:#EAEAEA;">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#EAEAEA;">
  <tr><td align="center" style="padding:32px 16px;">
    <table role="presentation" width="600" cellpadding="0" cellspacing="0" style="width:600px;max-width:100%;background:#FFFFFF;font-family:${FONT};color:${INK};">
      <tr><td style="background:${INK};padding:32px 40px 36px;">
        <table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr>
          <td><img src="${SITE}/email/fk-wordmark-on-dark.png" width="96" height="35" alt="fkodama" style="display:block;border:0;"></td>
          <td align="right" style="font-size:10px;letter-spacing:.25em;text-transform:uppercase;color:#8E8E8E;">Mission Control</td>
        </tr></table>
        <div style="height:40px;line-height:40px;">&nbsp;</div>
        <div style="font-size:11px;letter-spacing:.25em;text-transform:uppercase;color:#8E8E8E;">Week ${r.week} · ${esc(range)}</div>
        <div style="font-size:44px;line-height:.95;font-weight:900;letter-spacing:-.03em;text-transform:uppercase;color:#FFFFFF;margin-top:10px;">
          <span style="color:${RED};">${total}</span> ${word}<br>done.
        </div>
        <div style="font-size:14px;line-height:1.5;color:#8E8E8E;margin-top:14px;">${total ? "Here's what moved forward this week." : 'A quiet week on the board.'}</div>
      </td></tr>
      ${stats}
      ${areas}
      ${dayByDay}
      ${stillOpen}
      <tr><td style="padding:32px 40px 40px;">
        <a href="${SITE}/dashboard" style="display:inline-block;background:${RED};color:#FFFFFF;text-decoration:none;font-size:12px;font-weight:800;letter-spacing:.15em;text-transform:uppercase;padding:14px 22px;">Plan next week &rarr;</a>
      </td></tr>
      <tr><td style="background:${INK};padding:20px 40px;font-size:11px;line-height:1.6;color:#8E8E8E;">
        Sent every Sunday at 1am by Mission Control · franciskodama.com.br<br>
        <span style="color:#FFFFFF;">Good week. Rest up ;)</span>
      </td></tr>
    </table>
  </td></tr>
</table>
</body></html>`;

  return { subject, text, html, total };
}
