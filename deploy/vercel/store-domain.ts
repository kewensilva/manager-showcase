/**
 * Demonstração na Vercel sem domínio próprio: torna `<host>` (um alias
 * *.vercel.app já adicionado ao projeto da vitrine) o domínio principal ativo
 * da loja `<slug>`. Chamado por add-store-domain.sh.
 *
 *   tsx --tsconfig tsconfig.base.json deploy/vercel/store-domain.ts <slug> <host>
 */
import { PrismaPg } from '@prisma/adapter-pg';
import {
  DomainStatus,
  DomainType,
  PrismaClient,
} from '../../apps/api/src/generated/prisma/client';

const [slug, host] = process.argv.slice(2);
if (!slug || !host?.endsWith('.vercel.app')) {
  throw new Error('Uso: store-domain.ts <slug> <alias>.vercel.app');
}
const databaseUrl = process.env.DATABASE_URL;
if (!databaseUrl) throw new Error('DATABASE_URL não definido.');

const prisma = new PrismaClient({
  adapter: new PrismaPg({ connectionString: databaseUrl }),
});

async function main() {
  const tenant = await prisma.tenant.findUnique({ where: { slug } });
  if (!tenant) throw new Error(`Loja "${slug}" não encontrada.`);
  const hostname = host.toLowerCase();

  await prisma.$transaction([
    // No máximo um principal por loja (índice parcial): desmarca antes.
    prisma.tenantDomain.updateMany({
      where: { tenantId: tenant.id, isPrimary: true },
      data: { isPrimary: false },
    }),
    prisma.tenantDomain.upsert({
      where: { hostname },
      update: { status: DomainStatus.ACTIVE, isPrimary: true },
      create: {
        tenantId: tenant.id,
        hostname,
        type: DomainType.CUSTOM,
        status: DomainStatus.ACTIVE,
        isPrimary: true,
        verifiedAt: new Date(),
      },
    }),
  ]);
  console.log(`${slug} → https://${hostname}`);
}

main()
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
