import { NextRequest, NextResponse } from 'next/server';
import { isCronCall, sendToOwner } from '@/lib/email';
import { getReminders, renderReminderEmail } from '@/lib/life-admin-reminders';

// Life admin reminders. Runs daily at 13:00 UTC (8am Ottawa in winter, 9am
// in summer) and only sends when a deadline is 30 or 7 days away, or due.
// ?dry=1 renders without sending; add &html=1 to see the email, and
// &date=YYYY-MM-DD to pretend it is another day.

export async function GET(req: NextRequest) {
  if (!isCronCall(req)) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const params = req.nextUrl.searchParams;
  const dry = params.get('dry') === '1';
  const date = params.get('date');
  if (date && (!dry || !/^\d{4}-\d{2}-\d{2}$/.test(date))) {
    return NextResponse.json({ error: 'date needs dry=1 and YYYY-MM-DD' }, { status: 400 });
  }

  const reminders = await getReminders(date ?? undefined);
  if (!reminders.due.length) return NextResponse.json({ sent: false, due: 0 });

  const email = renderReminderEmail(reminders);
  if (dry && params.get('html') === '1') return new NextResponse(email.html, { headers: { 'Content-Type': 'text/html; charset=utf-8' } });
  if (dry) return NextResponse.json({ subject: email.subject, text: email.text });

  // Vercel can fire a cron twice: one email per day at most.
  const failed = await sendToOwner(email, 'life-admin', `life-admin-${reminders.today}`);
  if (failed) return NextResponse.json({ error: failed.error }, { status: failed.status });
  return NextResponse.json({ sent: true, due: reminders.due.length });
}
