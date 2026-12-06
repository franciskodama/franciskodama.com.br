import { auth } from '@/auth';
import { connection } from 'next/server';
import { redirect } from 'next/navigation';
import { PreviewClient } from '@/components/dashboard/preview/PreviewClient';
import { getPortfolioTraffic } from '@/lib/portfolio-traffic';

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

  const allowedEmails = (process.env.ADMIN_EMAIL || '')
    .split(',')
    .map((e) => e.trim().toLowerCase())
    .filter(Boolean);

  if (allowedEmails.length > 0 && !allowedEmails.includes(session.user.email.toLowerCase())) {
    redirect('/unauthorized');
  }

  // Only fetched after the login check, so analytics never load for visitors.
  const traffic = await getPortfolioTraffic();

  return <PreviewClient userName={session.user.name} traffic={traffic} />;
}
