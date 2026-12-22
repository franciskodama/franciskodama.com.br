import 'server-only';
import { getDb } from './db';
import { fromDbDate, getToday } from './dashboard-data';
import { daysBetween, formatDate } from './dashboard-shared';
import { emailPage, esc, INK, label, LINE, MUTED, RED, SITE } from './email';

// Life admin reminder email: goes out on the mornings when a deadline is
// exactly 30 days away, 7 days away, or due. Other deadlines that are
// overdue or within 30 days are listed below as context.

const REMIND_AT = [30, 7, 0];

type Item = { name: string; detail: string; dueDate: string; repeats: boolean; left: number };
export type Reminders = { today: string; due: Item[]; others: Item[] };

export async function getReminders(date?: string): Promise<Reminders> {
  const today = date ?? getToday().date;
  const rows = await getDb().deadline.findMany({ orderBy: { dueDate: 'asc' } });
  const items = rows.map((d) => {
    const dueDate = fromDbDate(d.dueDate);
    return { name: d.label, detail: d.detail, dueDate, repeats: Boolean(d.repeatYears), left: daysBetween(today, dueDate) };
  });
  const due = items.filter((i) => REMIND_AT.includes(i.left));
  return { today, due, others: items.filter((i) => i.left < 30 && !due.includes(i)) };
}

const days = (n: number) => `${n} ${n === 1 ? 'day' : 'days'}`;
const when = (left: number) => (left < 0 ? `${days(-left)} overdue` : left === 0 ? 'Due today' : `${days(left)} left`);

export function renderReminderEmail({ today, due, others }: Reminders) {
  const first = due[0];
  const lead = first.left === 0 ? `${first.name} is due today` : `${first.name} is due in ${days(first.left)}`;
  const subject = due.length > 1 ? `${lead}, and ${due.length - 1} more` : lead;
  const sub = (i: Item) => [i.detail, formatDate(i.dueDate)].filter(Boolean).join(' · ');

  const text = [
    `MISSION CONTROL · LIFE ADMIN · ${formatDate(today)}`,
    '',
    ...due.map((i) => `${when(i.left).toUpperCase()}: ${i.name} (${sub(i)})`),
    '',
    ...(others.length ? ['ALSO ON YOUR LIST', ...others.map((i) => `  ${when(i.left)}: ${i.name} (${sub(i)})`), ''] : []),
    `Open Life admin: ${SITE}/dashboard`,
  ].join('\n');

  const row = (i: Item) => {
    const urgent = i.left <= 7;
    return `<tr>
          <td style="padding:14px 12px 14px 0;border-top:1px solid ${LINE};">
            <div style="font-size:14px;font-weight:800;">${esc(i.name)}</div>
            <div style="font-size:12px;color:${MUTED};margin-top:2px;">${esc(sub(i))}</div>
          </td>
          <td align="right" style="padding:14px 0;border-top:1px solid ${LINE};font-size:12px;font-weight:800;white-space:nowrap;color:${urgent ? RED : INK};">${when(i.left)}</td>
        </tr>`;
  };
  const section = (title: string, items: Item[]) =>
    !items.length
      ? ''
      : `
      <tr><td style="padding:28px 40px 0;">
        <div style="${label}margin-bottom:12px;">${title}</div>
        <table role="presentation" width="100%" cellpadding="0" cellspacing="0">${items.map(row).join('')}</table>
      </td></tr>`;

  const headline =
    first.left === 0 ? `Due <span style="color:${RED};">today.</span>` : `<span style="color:${RED};">${first.left}</span> days<br>left.`;
  const html = emailPage({
    subject,
    eyebrow: `Life admin · ${formatDate(today)}`,
    headline,
    intro: due.some((i) => i.repeats)
      ? 'Once it is renewed, click the renew icon on the dashboard to move the date forward.'
      : 'Once it is done, delete it from the dashboard or change its date.',
    body: section('Reminder', due) + section('Also on your list', others),
    button: 'Open dashboard',
    footer: 'Sent 30 days before, 7 days before and on the due date by Mission Control · franciskodama.com.br',
  });

  return { subject, text, html };
}
