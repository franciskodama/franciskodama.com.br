import { config } from 'dotenv';
import { defineConfig } from 'prisma/config';

// Next.js keeps local secrets in .env.local; the Prisma CLI reads them from here.
config({ path: '.env.local' });

export default defineConfig({
  schema: 'prisma/schema.prisma',
  migrations: { path: 'prisma/migrations' },
  // generate runs without a database (e.g. first deploy); migrate needs the real URL.
  datasource: { url: process.env.DATABASE_URL ?? 'postgresql://placeholder' },
});
