import 'server-only';
import { checkInUrl } from './check-in';
import { getDb } from './db';
import { fromDbDate } from './dashboard-data';
import { formatDate, mondayOf, practicesToRemind } from './dashboard-shared';
import { emailPage, esc, INK, label, LINE, MUTED, RED, SITE } from './email';

// Daily practice reminder email, sent around 1pm and 4pm Ottawa time when
// something is still open. The rules live in practicesToRemind.

type Open = ReturnType<typeof practicesToRemind>;

export async function getOpenPractices(today: string, hour: number): Promise<Open> {
  const rows = await getDb().checkIn.findMany({
    where: { day: { gte: new Date(`${mondayOf(today)}T00:00:00Z`), lte: new Date(`${today}T00:00:00Z`) } },
  });
  const checkIns: Record<string, string[]> = {};
  for (const r of rows) (checkIns[r.practiceId] ??= []).push(fromDbDate(r.day));
  return practicesToRemind(checkIns, today, hour);
}

export function renderPracticeEmail(open: Open, today: string) {
  const n = open.length;
  const subject = n === 1 ? `Still open today: ${open[0].label}` : `${n} practices still open today`;
  const progress = (p: Open[number]) => `${p.thisWeek} of ${p.perWeek} this week`;

  const text = [
    `MISSION CONTROL · DAILY PRACTICE · ${formatDate(today)}`,
    '',
    ...open.map((p) => `  ${p.label} (${progress(p)}). Done: ${checkInUrl(p.id, today)}`),
    '',
    `Dashboard: ${SITE}/dashboard`,
  ].join('\n');

  const rows = open
    .map(
      (p) => `<tr>
          <td style="padding:14px 12px 14px 0;border-top:1px solid ${LINE};"><div style="font-size:14px;font-weight:800;">${esc(p.label)}</div><div style="font-size:12px;color:${MUTED};margin-top:2px;">${progress(p)}</div></td>
          <td align="right" style="padding:14px 0;border-top:1px solid ${LINE};"><a href="${esc(checkInUrl(p.id, today))}" style="display:inline-block;border:1px solid ${INK};color:${INK};text-decoration:none;font-size:12px;font-weight:800;padding:10px 18px;">Done</a></td>
        </tr>`
    )
    .join('');

  const html = emailPage({
    subject,
    eyebrow: `Daily practice · ${formatDate(today)}`,
    headline: `<span style="color:${RED};">${n}</span> still<br>open.`,
    intro: 'There is still time today. Already did one? Tap Done and confirm.',
    body: `
      <tr><td style="padding:28px 40px 0;">
        <div style="${label}margin-bottom:12px;">Still open today</div>
        <table role="presentation" width="100%" cellpadding="0" cellspacing="0">${rows}</table>
      </td></tr>`,
    button: 'Open dashboard',
    footer: 'Sent around 1pm and 4pm, only when a practice is still open, by Mission Control · franciskodama.com.br',
  });

  return { subject, text, html };
}
