import { NextRequest, NextResponse } from 'next/server';
import { isCronCall, sendToOwner } from '@/lib/email';
import { getWeekReport, renderWeekEmail } from '@/lib/weekly-done';

// Weekly "Done this week" email, Sundays at 1am Ottawa time.
// Vercel cron runs in UTC, so vercel.json calls this at 05:00 and 06:00 UTC
// on Sundays and only the call that lands at 1am Ottawa sends (EDT or EST).
// Protected by CRON_SECRET, which Vercel sends as a Bearer token.

export async function GET(req: NextRequest) {
  if (!isCronCall(req)) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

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

  const failed = await sendToOwner(email, 'weekly-done');
  if (failed) return NextResponse.json({ error: failed.error }, { status: failed.status });
  return NextResponse.json({ sent: true, tasks });
}
