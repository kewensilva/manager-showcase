/**
 * Seed de desenvolvimento: templates, plano, Super Admin e duas lojas de
 * demonstração completas — base do teste de isolamento entre tenants.
 *
 * Idempotente: pode ser executado várias vezes sem duplicar dados.
 * Senhas e e-mails vêm do .env (valores apenas de desenvolvimento).
 */
import 'dotenv/config';
import { hash } from '@node-rs/argon2';
import { PrismaPg } from '@prisma/adapter-pg';
import {
  DomainStatus,
  DomainType,
  LeadSource,
  LeadStatus,
  MembershipRole,
  PlatformRole,
  Prisma,
  PrismaClient,
  ProductCategory,
  ProductStatus,
  StorefrontStatus,
  SubscriptionStatus,
  TenantStatus,
  UserStatus,
} from '../apps/api/src/generated/prisma/client';

if (process.env.NODE_ENV === 'production') {
  throw new Error('O seed de desenvolvimento não pode rodar em produção.');
}

const databaseUrl = process.env.DATABASE_URL;
if (!databaseUrl) {
  throw new Error('DATABASE_URL não definido.');
}

const prisma = new PrismaClient({
  adapter: new PrismaPg({ connectionString: databaseUrl }),
});

const baseDomain = process.env.PLATFORM_BASE_DOMAIN ?? 'localhost';
const superAdminEmail = (
  process.env.SEED_SUPER_ADMIN_EMAIL ?? 'admin@showcase.test'
).toLowerCase();
const defaultPassword = process.env.SEED_DEFAULT_PASSWORD ?? 'showcase-dev';

const templates = [
  {
    key: 'classic',
    name: 'Clássico',
    description: 'Layout tradicional com destaque para o catálogo.',
  },
  {
    key: 'modern',
    name: 'Moderno',
    description: 'Visual limpo com banner amplo e cards grandes.',
  },
  {
    key: 'bold',
    name: 'Impacto',
    description: 'Cores fortes e foco em ofertas em destaque.',
  },
] as const;

interface DemoProduct {
  slug: string;
  name: string;
  brand: string;
  model: string;
  year: number;
  category: ProductCategory;
  price: string | null;
  status: ProductStatus;
  featured?: boolean;
  spec: {
    batteryKwh: string;
    rangeKm: number;
    topSpeedKmh: number;
    motorPowerW: number;
    chargingTimeHours: string;
    weightKg: string;
  };
}

interface DemoStore {
  slug: string;
  name: string;
  templateKey: (typeof templates)[number]['key'];
  primaryColor: string;
  secondaryColor: string;
  whatsappNumber: string;
  city: string;
  state: string;
  customDomain: string;
  adminEmail: string;
  operatorEmail: string;
  products: DemoProduct[];
}

const stores: DemoStore[] = [
  {
    slug: 'volt-motos',
    name: 'Volt Motos',
    templateKey: 'classic',
    primaryColor: '#1F6FEB',
    secondaryColor: '#0B1F3A',
    whatsappNumber: '5511900000001',
    city: 'São Paulo',
    state: 'SP',
    customDomain: 'www.voltmotos.test',
    adminEmail: 'admin@voltmotos.test',
    operatorEmail: 'vendas@voltmotos.test',
    products: [
      {
        slug: 'volt-city-3000',
        name: 'Volt City 3000',
        brand: 'Volt',
        model: 'City 3000',
        year: 2026,
        category: ProductCategory.MOTORCYCLE,
        price: '18990.00',
        status: ProductStatus.ACTIVE,
        featured: true,
        spec: {
          batteryKwh: '3.20',
          rangeKm: 110,
          topSpeedKmh: 85,
          motorPowerW: 3000,
          chargingTimeHours: '6.0',
          weightKg: '98.0',
        },
      },
      {
        slug: 'volt-sport-5000',
        name: 'Volt Sport 5000',
        brand: 'Volt',
        model: 'Sport 5000',
        year: 2026,
        category: ProductCategory.MOTORCYCLE,
        price: null,
        status: ProductStatus.ACTIVE,
        spec: {
          batteryKwh: '5.40',
          rangeKm: 150,
          topSpeedKmh: 110,
          motorPowerW: 5000,
          chargingTimeHours: '7.5',
          weightKg: '125.0',
        },
      },
      {
        slug: 'volt-mini-rascunho',
        name: 'Volt Mini (rascunho)',
        brand: 'Volt',
        model: 'Mini',
        year: 2027,
        category: ProductCategory.SCOOTER,
        price: '7990.00',
        status: ProductStatus.DRAFT,
        spec: {
          batteryKwh: '1.50',
          rangeKm: 50,
          topSpeedKmh: 32,
          motorPowerW: 1000,
          chargingTimeHours: '4.0',
          weightKg: '55.0',
        },
      },
    ],
  },
  {
    slug: 'eco-scooters',
    name: 'Eco Scooters',
    templateKey: 'modern',
    primaryColor: '#16A34A',
    secondaryColor: '#052E16',
    whatsappNumber: '5521900000002',
    city: 'Rio de Janeiro',
    state: 'RJ',
    customDomain: 'www.ecoscooters.test',
    adminEmail: 'admin@ecoscooters.test',
    operatorEmail: 'loja@ecoscooters.test',
    products: [
      {
        slug: 'eco-urban-s1',
        name: 'Eco Urban S1',
        brand: 'Eco',
        model: 'Urban S1',
        year: 2026,
        category: ProductCategory.SCOOTER,
        price: '9490.00',
        status: ProductStatus.ACTIVE,
        featured: true,
        spec: {
          batteryKwh: '2.00',
          rangeKm: 70,
          topSpeedKmh: 45,
          motorPowerW: 1500,
          chargingTimeHours: '5.0',
          weightKg: '62.0',
        },
      },
      {
        slug: 'eco-cargo-x',
        name: 'Eco Cargo X',
        brand: 'Eco',
        model: 'Cargo X',
        year: 2025,
        category: ProductCategory.SCOOTER,
        price: '12990.00',
        status: ProductStatus.UNAVAILABLE,
        spec: {
          batteryKwh: '3.00',
          rangeKm: 90,
          topSpeedKmh: 50,
          motorPowerW: 2000,
          chargingTimeHours: '6.0',
          weightKg: '80.0',
        },
      },
      {
        slug: 'eco-bike-e2',
        name: 'Eco Bike E2',
        brand: 'Eco',
        model: 'E2',
        year: 2026,
        category: ProductCategory.BICYCLE,
        price: '5490.00',
        status: ProductStatus.ACTIVE,
        spec: {
          batteryKwh: '0.50',
          rangeKm: 60,
          topSpeedKmh: 25,
          motorPowerW: 350,
          chargingTimeHours: '4.0',
          weightKg: '24.0',
        },
      },
    ],
  },
];

async function seedTemplates() {
  const versions = new Map<string, string>();
  for (const t of templates) {
    const template = await prisma.template.upsert({
      where: { key: t.key },
      update: { name: t.name, description: t.description },
      create: t,
    });
    const version = await prisma.templateVersion.upsert({
      where: { templateId_version: { templateId: template.id, version: 1 } },
      update: {},
      create: {
        templateId: template.id,
        version: 1,
        releaseNotes: 'Versão inicial.',
        configSchema: {
          type: 'object',
          properties: {
            showFeaturedSection: { type: 'boolean', default: true },
          },
        },
      },
    });
    versions.set(t.key, version.id);
  }
  return versions;
}

async function seedPlan() {
  return prisma.plan.upsert({
    where: { code: 'basic' },
    update: {},
    create: {
      code: 'basic',
      name: 'Básico',
      description: 'Plano inicial com vitrine e catálogo.',
      maxProducts: 100,
      maxUsers: 5,
      priceMonthly: new Prisma.Decimal('199.00'),
    },
  });
}

async function upsertUser(
  email: string,
  name: string,
  passwordHash: string,
  platformRole: PlatformRole | null = null,
) {
  return prisma.user.upsert({
    where: { email },
    update: {},
    create: {
      email,
      name,
      passwordHash,
      status: UserStatus.ACTIVE,
      platformRole,
    },
  });
}

async function seedStore(
  store: DemoStore,
  templateVersionId: string,
  planId: string,
  passwordHash: string,
) {
  const tenant = await prisma.tenant.upsert({
    where: { slug: store.slug },
    update: {},
    create: {
      slug: store.slug,
      name: store.name,
      legalName: `${store.name} Comércio de Veículos Ltda`,
      status: TenantStatus.ACTIVE,
    },
  });
  const tenantId = tenant.id;

  await prisma.storefront.upsert({
    where: { tenantId },
    update: {},
    create: {
      tenantId,
      templateVersionId,
      status: StorefrontStatus.PUBLISHED,
      seoTitle: `${store.name} — veículos elétricos em ${store.city}`,
      seoDescription: `Motos, scooters e bikes elétricas na ${store.name}.`,
      publishedAt: new Date(),
    },
  });

  await prisma.tenantTheme.upsert({
    where: { tenantId },
    update: {},
    create: {
      tenantId,
      displayName: store.name,
      primaryColor: store.primaryColor,
      secondaryColor: store.secondaryColor,
      logoKey: `tenants/${store.slug}/branding/logo.png`,
    },
  });

  await prisma.storeSettings.upsert({
    where: { tenantId },
    update: {},
    create: {
      tenantId,
      whatsappNumber: store.whatsappNumber,
      email: store.adminEmail,
      city: store.city,
      state: store.state,
      about: `A ${store.name} é especialista em mobilidade elétrica.`,
      openingHours: { 'mon-fri': '09:00-18:00', sat: '09:00-13:00' },
    },
  });

  await prisma.tenantDomain.upsert({
    where: { hostname: `${store.slug}.${baseDomain}` },
    update: {},
    create: {
      tenantId,
      hostname: `${store.slug}.${baseDomain}`,
      type: DomainType.SUBDOMAIN,
      status: DomainStatus.ACTIVE,
      isPrimary: true,
      verifiedAt: new Date(),
    },
  });
  await prisma.tenantDomain.upsert({
    where: { hostname: store.customDomain },
    update: {},
    create: {
      tenantId,
      hostname: store.customDomain,
      type: DomainType.CUSTOM,
      status: DomainStatus.PENDING,
      verificationToken: `showcase-verify=${store.slug}`,
    },
  });

  const hasSubscription = await prisma.subscription.findFirst({
    where: { tenantId },
  });
  if (!hasSubscription) {
    await prisma.subscription.create({
      data: {
        tenantId,
        planId,
        status: SubscriptionStatus.ACTIVE,
        startsAt: new Date(),
      },
    });
  }

  const admin = await upsertUser(
    store.adminEmail,
    `Admin ${store.name}`,
    passwordHash,
  );
  const operator = await upsertUser(
    store.operatorEmail,
    `Vendedor ${store.name}`,
    passwordHash,
  );
  for (const [user, role] of [
    [admin, MembershipRole.STORE_ADMIN],
    [operator, MembershipRole.STORE_OPERATOR],
  ] as const) {
    await prisma.membership.upsert({
      where: { userId_tenantId: { userId: user.id, tenantId } },
      update: {},
      create: { userId: user.id, tenantId, role },
    });
  }

  const productIds: string[] = [];
  for (const p of store.products) {
    const { spec, price, ...data } = p;
    const product = await prisma.product.upsert({
      where: { tenantId_slug: { tenantId, slug: p.slug } },
      update: {},
      create: {
        ...data,
        tenantId,
        price: price === null ? null : new Prisma.Decimal(price),
        description: `${p.name}: autonomia de ${spec.rangeKm} km e velocidade máxima de ${spec.topSpeedKmh} km/h.`,
      },
    });
    productIds.push(product.id);

    await prisma.productSpecification.upsert({
      where: { productId: product.id },
      update: {},
      create: {
        tenantId,
        productId: product.id,
        batteryKwh: new Prisma.Decimal(spec.batteryKwh),
        rangeKm: spec.rangeKm,
        topSpeedKmh: spec.topSpeedKmh,
        motorPowerW: spec.motorPowerW,
        chargingTimeHours: new Prisma.Decimal(spec.chargingTimeHours),
        weightKg: new Prisma.Decimal(spec.weightKg),
        extra: [{ label: 'Garantia', value: '12 meses' }],
      },
    });

    const imageCount = await prisma.productImage.count({
      where: { productId: product.id },
    });
    if (imageCount === 0) {
      await prisma.productImage.createMany({
        data: [0, 1].map((position) => ({
          tenantId,
          productId: product.id,
          position,
          storageKey: `tenants/${store.slug}/products/${p.slug}/${position}.jpg`,
          altText: `${p.name} — foto ${position + 1}`,
        })),
      });
    }
  }

  const leadCount = await prisma.lead.count({ where: { tenantId } });
  if (leadCount === 0) {
    await prisma.lead.createMany({
      data: [
        {
          tenantId,
          productId: productIds[0],
          name: `Cliente A ${store.name}`,
          phone: '11988887777',
          message: 'Gostaria de agendar um test ride.',
          source: LeadSource.PRODUCT_PAGE,
          status: LeadStatus.NEW,
          consentAt: new Date(),
        },
        {
          tenantId,
          name: `Cliente B ${store.name}`,
          email: `cliente.b@${store.slug}.test`,
          message: 'Vocês aceitam usado na troca?',
          source: LeadSource.CONTACT_FORM,
          status: LeadStatus.CONTACTED,
          consentAt: new Date(),
        },
      ],
    });
  }

  return tenant;
}

async function main() {
  const passwordHash = await hash(defaultPassword);
  const versions = await seedTemplates();
  const plan = await seedPlan();

  const superAdmin = await upsertUser(
    superAdminEmail,
    'Super Admin',
    passwordHash,
    PlatformRole.SUPER_ADMIN,
  );

  for (const store of stores) {
    const versionId = versions.get(store.templateKey);
    if (!versionId) throw new Error(`Template ${store.templateKey} ausente.`);
    const tenant = await seedStore(store, versionId, plan.id, passwordHash);

    const alreadyAudited = await prisma.auditLog.findFirst({
      where: { tenantId: tenant.id, action: 'tenant.create' },
    });
    if (!alreadyAudited) {
      await prisma.auditLog.create({
        data: {
          tenantId: tenant.id,
          actorUserId: superAdmin.id,
          action: 'tenant.create',
          entityType: 'Tenant',
          entityId: tenant.id,
          metadata: { source: 'seed' },
        },
      });
    }
  }

  const counts = {
    tenants: await prisma.tenant.count(),
    users: await prisma.user.count(),
    products: await prisma.product.count(),
    leads: await prisma.lead.count(),
  };
  console.log('Seed concluído:', counts);
}

main()
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
