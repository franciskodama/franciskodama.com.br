import { NextRequest, NextResponse } from 'next/server';
import { getToday } from '@/lib/dashboard-data';
import { isCronCall, sendToOwner } from '@/lib/email';
import { trackEmail } from '@/lib/email-jobs';
import { getOpenPractices, renderPracticeEmail } from '@/lib/practice-reminders';

// Daily practice reminders at ?at=13 and ?at=16, Ottawa time. Vercel cron
// runs in UTC, so vercel.json calls each one twice (EDT and EST) and only the
// call that lands on that hour in Ottawa sends.
// ?dry=1 renders at any time without sending; add &html=1 to see the email,
// and &date=YYYY-MM-DD to pretend it is another day.

export async function GET(req: NextRequest) {
  if (!isCronCall(req)) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const params = req.nextUrl.searchParams;
  const dry = params.get('dry') === '1';
  const at = Number(params.get('at'));
  if (at !== 13 && at !== 16) return NextResponse.json({ error: 'at must be 13 or 16' }, { status: 400 });
  const date = params.get('date');
  if (date && (!dry || !/^\d{4}-\d{2}-\d{2}$/.test(date))) {
    return NextResponse.json({ error: 'date needs dry=1 and YYYY-MM-DD' }, { status: 400 });
  }

  const now = new Date();
  const hour = Number(now.toLocaleString('en-CA', { timeZone: 'America/Toronto', hour: 'numeric', hourCycle: 'h23' }));
  if (!dry && hour !== at) return NextResponse.json({ skipped: `not ${at}h in Ottawa (hour ${hour})` });

  const today = date ?? getToday(now).date;
  if (dry) {
    const open = await getOpenPractices(today, at);
    if (!open.length) return NextResponse.json({ sent: false, open: 0 });
    const email = renderPracticeEmail(open, today);
    if (params.get('html') === '1') return new NextResponse(email.html, { headers: { 'Content-Type': 'text/html; charset=utf-8' } });
    return NextResponse.json({ subject: email.subject, text: email.text });
  }

  return trackEmail(at === 13 ? 'practices-13' : 'practices-16', async () => {
    const open = await getOpenPractices(today, at);
    if (!open.length) return { result: 'quiet', body: { sent: false, open: 0 } };
    // Vercel can fire a cron twice: one email per slot and day at most.
    const failed = await sendToOwner(renderPracticeEmail(open, today), 'practices', `practices-${today}-${at}`);
    if (failed) return { result: 'failed', body: { error: failed.error }, status: failed.status };
    return { result: 'sent', body: { sent: true, open: open.length } };
  });
}
