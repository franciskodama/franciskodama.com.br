import { NextRequest, NextResponse } from 'next/server';
import { checkInPath, isCheckedIn, readCheckInLink, saveCheckIn } from '@/lib/check-in';
import { formatDate, shortDay } from '@/lib/dashboard-shared';
import { esc } from '@/lib/email';

// One-tap check-in, opened from the "Done" links in the practice reminders.
// GET only shows the page: mail apps open links in advance to scan them, so
// saving on GET would check practices in by itself. The button POSTs.

const HEADERS = {
  'Content-Type': 'text/html; charset=utf-8',
  'Cache-Control': 'no-store',
  'Referrer-Policy': 'no-referrer', // the link is the permission: don't leak it
  'X-Robots-Tag': 'noindex, nofollow',
  'Content-Security-Policy': "default-src 'none'; style-src 'unsafe-inline'; form-action 'self'; frame-ancestors 'none'; base-uri 'none'",
};

function page(p: { title: string; eyebrow: string; text: string; form?: string }, status = 200) {
  return new NextResponse(
    `<!DOCTYPE html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>${esc(p.title)}</title>
<style>
  *{box-sizing:border-box}
  body{margin:0;min-height:100vh;min-height:100svh;display:flex;flex-direction:column;justify-content:center;padding:32px 24px;background:#1C1C1C;color:#fff;font-family:Montserrat,Helvetica,Arial,sans-serif}
  main{width:100%;max-width:420px;margin:0 auto}
  .eyebrow{font-size:12px;letter-spacing:.2em;text-transform:uppercase;color:#A8A8A8}
  h1{font-size:44px;line-height:1;font-weight:900;letter-spacing:-.03em;text-transform:uppercase;margin:12px 0 16px;overflow-wrap:break-word}
  p{font-size:16px;line-height:1.5;color:#A8A8A8;margin:0 0 32px}
  button,a{display:block;width:100%;padding:18px;font-family:inherit;font-weight:800;font-size:15px;line-height:1.2;letter-spacing:.12em;text-transform:uppercase;text-align:center;text-decoration:none;border:0;border-radius:2px;cursor:pointer}
  .primary{background:#ED1C24;color:#fff}
  .quiet{background:transparent;color:#fff;border:1px solid #6B6B6B}
  a{margin-top:12px;color:#A8A8A8;font-weight:600;font-size:13px}
  :focus-visible{outline:3px solid #fff;outline-offset:3px}
</style></head>
<body><main>
  <div class="eyebrow">${esc(p.eyebrow)}</div>
  <h1>${esc(p.title)}</h1>
  <p>${esc(p.text)}</p>
  ${p.form ?? ''}
  <a href="/dashboard">Open dashboard</a>
</main></body></html>`,
    { status, headers: HEADERS }
  );
}

const invalid = () => page({ title: 'Link not valid', eyebrow: 'Daily practice', text: 'Check in on the dashboard instead.' }, 400);
const expired = (label: string, day: string) =>
  page(
    { title: 'Link expired', eyebrow: label, text: `This link was for ${formatDate(day)}. Correct that day in the monthly view on the dashboard.` },
    410
  );

export async function GET(req: NextRequest) {
  const link = readCheckInLink(req.nextUrl.searchParams);
  if (link.status === 'invalid') return invalid();
  if (link.status === 'expired') return expired(link.label, link.day);

  const done = await isCheckedIn(link.id, link.day);
  const fields = ['p', 'd', 's'].map((k) => `<input type="hidden" name="${k}" value="${esc(req.nextUrl.searchParams.get(k) ?? '')}">`).join('');
  return page({
    title: link.label,
    eyebrow: `${shortDay(link.day)}, ${formatDate(link.day)}`,
    text: done ? 'Done. It is checked in for this day.' : 'Did you do it?',
    form: `<form method="post" action="/check-in">${fields}<input type="hidden" name="done" value="${done ? 0 : 1}">
    <button class="${done ? 'quiet' : 'primary'}">${done ? 'Undo' : 'Yes, done'}</button></form>`,
  });
}

export async function POST(req: NextRequest) {
  const form = await req.formData().catch(() => new FormData());
  const link = readCheckInLink(form);
  const done = form.get('done');
  if (link.status === 'invalid' || (done !== '0' && done !== '1')) return invalid();
  if (link.status === 'expired') return expired(link.label, link.day);

  await saveCheckIn(link.id, link.day, done === '1');
  // Back to GET, so reloading the page doesn't send the form again.
  return new NextResponse(null, { status: 303, headers: { Location: checkInPath(link.id, link.day), 'Cache-Control': 'no-store', 'Referrer-Policy': 'no-referrer' } });
}
