import { auth } from '@/auth';
import { redirect } from 'next/navigation';
import { PreviewClient } from '@/components/dashboard/preview/PreviewClient';

export const metadata = {
  title: 'Mission Control Preview | Francis Kodama',
  robots: { index: false, follow: false },
};

export const instant = false;

export default async function DashboardPreviewPage() {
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

  return <PreviewClient userName={session.user.name} />;
}
