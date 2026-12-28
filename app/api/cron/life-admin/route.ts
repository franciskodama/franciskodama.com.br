import { NextRequest, NextResponse } from 'next/server';
import { isCronCall, sendToOwner } from '@/lib/email';
import { trackEmail } from '@/lib/email-jobs';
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

  if (dry) {
    const reminders = await getReminders(date ?? undefined);
    if (!reminders.due.length) return NextResponse.json({ sent: false, due: 0 });
    const email = renderReminderEmail(reminders);
    if (params.get('html') === '1') return new NextResponse(email.html, { headers: { 'Content-Type': 'text/html; charset=utf-8' } });
    return NextResponse.json({ subject: email.subject, text: email.text });
  }

  return trackEmail('life-admin', async () => {
    const reminders = await getReminders();
    if (!reminders.due.length) return { result: 'quiet', body: { sent: false, due: 0 } };
    // Vercel can fire a cron twice: one email per day at most.
    const failed = await sendToOwner(renderReminderEmail(reminders), 'life-admin', `life-admin-${reminders.today}`);
    if (failed) return { result: 'failed', body: { error: failed.error }, status: failed.status };
    return { result: 'sent', body: { sent: true, due: reminders.due.length } };
  });
}
