import { auth } from '@/auth';
import { connection } from 'next/server';
import { redirect } from 'next/navigation';
import { PreviewClient } from '@/components/dashboard/preview/PreviewClient';
import { getPortfolioTraffic } from '@/lib/portfolio-traffic';
import { getAdmin } from '@/lib/admin';
import { getDashboardData } from '@/lib/dashboard-data';

export const metadata = {
  title: 'Mission Control Preview | Francis Kodama',
  robots: { index: false, follow: false },
};

export const instant = false;

export default async function DashboardPreviewPage() {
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

  // Only fetched after the login check, so private data never loads for visitors.
  const [traffic, data] = await Promise.all([getPortfolioTraffic(), getDashboardData()]);

  return <PreviewClient userName={admin.name} traffic={traffic} data={data} />;
}
