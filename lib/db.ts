import 'server-only';
import { PrismaClient } from '@prisma/client';
import { PrismaNeon } from '@prisma/adapter-neon';

// Until DATABASE_URL is set, the dashboard falls back to mock data.
export const hasDb = Boolean(process.env.DATABASE_URL);

const globalForPrisma = globalThis as unknown as { prisma?: PrismaClient };

function createClient() {
  const adapter = new PrismaNeon({ connectionString: process.env.DATABASE_URL as string });
  return new PrismaClient({ adapter });
}

export function getDb(): PrismaClient {
  if (!hasDb) throw new Error('DATABASE_URL is not set');
  if (!globalForPrisma.prisma) globalForPrisma.prisma = createClient();
  return globalForPrisma.prisma;
}
