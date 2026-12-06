import 'server-only';
import { auth } from '@/auth';

// The signed-in admin, or null. Every dashboard page and Server Action checks this:
// Server Actions are reachable by direct POST, not only through the UI.
export async function getAdmin() {
  const session = await auth();
  const email = session?.user?.email?.toLowerCase();
  if (!email) return null;
  const allowed = (process.env.ADMIN_EMAIL || '')
    .split(',')
    .map((e) => e.trim().toLowerCase())
    .filter(Boolean);
  if (allowed.length > 0 && !allowed.includes(email)) return null;
  return session!.user!;
}

export async function requireAdmin() {
  const admin = await getAdmin();
  if (!admin) throw new Error('Unauthorized');
  return admin;
}
