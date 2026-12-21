import { NextRequest, NextResponse } from 'next/server';
import { getWeekReport, renderWeekEmail } from '@/lib/weekly-done';

// Weekly "Done this week" email, Sundays at 1am Ottawa time.
// Vercel cron runs in UTC, so vercel.json calls this at 05:00 and 06:00 UTC
// on Sundays and only the call that lands at 1am Ottawa sends (EDT or EST).
// Protected by CRON_SECRET, which Vercel sends as a Bearer token.

export async function GET(req: NextRequest) {
  const secret = process.env.CRON_SECRET;
  if (!secret || req.headers.get('authorization') !== `Bearer ${secret}`) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const params = req.nextUrl.searchParams;
  const force = params.get('force') === '1'; // manual run, any time
  const dry = params.get('dry') === '1'; // render only, send nothing

  const now = new Date();
  const ottawaHour = Number(now.toLocaleString('en-CA', { timeZone: 'America/Toronto', hour: 'numeric', hourCycle: 'h23' }));
  if (!force && ottawaHour !== 1) {
    return NextResponse.json({ skipped: `not 1am in Ottawa (hour ${ottawaHour})` });
  }

  const email = renderWeekEmail(await getWeekReport(now));
  const tasks = email.total;
  // ?dry=1&html=1 returns the email itself, to preview it in a browser.
  if (dry && params.get('html') === '1') return new NextResponse(email.html, { headers: { 'Content-Type': 'text/html; charset=utf-8' } });
  if (dry) return NextResponse.json({ subject: email.subject, text: email.text, tasks });

  const recipient = process.env.WEEKLY_REPORT_TO;
  const apiKey = process.env.RESEND_API_KEY;
  if (!recipient || !apiKey) {
    return NextResponse.json({ error: 'WEEKLY_REPORT_TO or RESEND_API_KEY is not set' }, { status: 500 });
  }

  const res = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: { Authorization: `Bearer ${apiKey}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      from: process.env.WEEKLY_REPORT_FROM || 'Mission Control <dashboard@franciskodama.com.br>',
      to: [recipient],
      subject: email.subject,
      text: email.text,
      html: email.html,
    }),
  });
  if (!res.ok) {
    const detail = await res.text();
    console.error('[weekly-done] Resend error', res.status, detail);
    return NextResponse.json({ error: 'Email failed', status: res.status }, { status: 502 });
  }
  return NextResponse.json({ sent: true, tasks });
}
