import 'dotenv/config';
import { defineConfig } from 'prisma/config';

export default defineConfig({
  schema: 'prisma/schema.prisma',
  migrations: {
    path: 'prisma/migrations',
    seed: 'tsx --tsconfig tsconfig.base.json prisma/seed.ts',
  },
  datasource: {
    // Migrations usam a conexão direta (no Supabase, a porta 5432 sem pooler);
    // a aplicação usa DATABASE_URL, que pode passar pelo pooler.
    // `prisma generate` não precisa de conexão.
    url: process.env.DIRECT_URL || process.env.DATABASE_URL || '',
  },
});
