import { auth } from '@/auth';
import { connection } from 'next/server';
import { redirect } from 'next/navigation';
import { cookies } from 'next/headers';
import { DashboardClient } from '@/components/dashboard/DashboardClient';
import { getSiteTraffic } from '@/lib/site-traffic';
import { getAdmin } from '@/lib/admin';
import { getDashboardData } from '@/lib/dashboard-data';
import { getSpending } from '@/lib/monkey-business';
import { getNetWorth } from '@/lib/trezo';
import { getHabits } from '@/lib/handyforme';
import { getMori } from '@/lib/monkey-mori';
import { getCalendarWeek } from '@/lib/calendar';
import { getEnglish } from '@/lib/english';
import { getEmailHealth } from '@/lib/email-jobs';

export const metadata = {
  title: 'Mission Control | Francis Kodama',
  description: 'Private Command Center',
  robots: { index: false, follow: false },
};

export const instant = false;

export default async function DashboardPage() {
  // Session reading uses crypto: render per request, not at prerender.
  await connection();
  const session = await auth();
  if (!session?.user?.email) {
    redirect('/login');
  }

  const admin = await getAdmin();
  if (!admin) {
    redirect('/unauthorized');
  }

  // "Hide values" toggle, remembered per browser (set by DashboardClient).
  const hideValues = (await cookies()).get('dash-hide-values')?.value === '1';

  // Only fetched after the login check, so private data never loads for visitors.
  const [portfolioTraffic, trezoTraffic, data, spending, netWorthLive, habitsLive, moriLive, calendarLive, englishLive, emails] = await Promise.all([
    getSiteTraffic('portfolio'),
    getSiteTraffic('trezo'),
    getDashboardData(),
    getSpending(),
    getNetWorth(),
    getHabits(),
    getMori(),
    getCalendarWeek(),
    getEnglish(),
    getEmailHealth(),
  ]);

  return (
    <DashboardClient
      userName={admin.name}
      userEmail={admin.email ?? ''}
      traffic={{ portfolio: portfolioTraffic, trezo: trezoTraffic }}
      spendingLive={spending}
      netWorthLive={netWorthLive}
      habitsLive={habitsLive}
      moriLive={moriLive}
      calendarLive={calendarLive}
      englishLive={englishLive}
      emails={emails}
      hideValues={hideValues}
      data={data}
    />
  );
}
