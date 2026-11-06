/**
 * Seed de desenvolvimento: templates, plano, Super Admin e três lojas de
 * demonstração completas (uma por template novo) — base do teste de
 * isolamento entre tenants.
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
  AddonKind,
  LeadSource,
  LeadStatus,
  ServiceItemKind,
  ServiceOrderStatus,
  ServiceOrderType,
  ServiceType,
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
import {
  planMaintenance,
  planWarranties,
} from '../apps/api/src/modules/aftersales/sale-plan';
import {
  type SpecValues,
  classifyVehicle,
  isSpecColumn,
} from '@manager-showcase/shared/vehicle';

// Em produção o seed só cria a base (templates, plano e o Super Admin) e exige
// e-mail e senha explícitos; as lojas de demonstração dependem de
// SEED_DEMO_STORES=true (ver docs/04-architecture/deploy-vps.md).
const production = process.env.NODE_ENV === 'production';
const seedDemoStores = production
  ? process.env.SEED_DEMO_STORES === 'true'
  : process.env.SEED_DEMO_STORES !== 'false';
if (production) {
  if (!process.env.SEED_SUPER_ADMIN_EMAIL) {
    throw new Error('Em produção, defina SEED_SUPER_ADMIN_EMAIL.');
  }
  const password = process.env.SEED_DEFAULT_PASSWORD ?? '';
  if (password.length < 12 || password === 'showcase-dev') {
    throw new Error(
      'Em produção, SEED_DEFAULT_PASSWORD precisa de ao menos 12 caracteres (e não pode ser a senha de desenvolvimento).',
    );
  }
}

const databaseUrl = process.env.DATABASE_URL;
if (!databaseUrl) {
  throw new Error('DATABASE_URL não definido.');
}

const decimalOrNull = (value: unknown) =>
  typeof value === 'number' ? new Prisma.Decimal(String(value)) : null;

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
  {
    key: 'aurora',
    name: 'Aurora',
    description:
      'Claro e luminoso: veículo em destaque, números de autonomia, test ride e comparador.',
  },
  {
    key: 'neon',
    name: 'Neon',
    description:
      'Escuro com cor vibrante: categorias em blocos e grade de ofertas.',
  },
  {
    key: 'pulse',
    name: 'Pulso',
    description:
      'Escuro e tipográfico: busca em destaque, populares e categorias com imagem.',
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
  description?: string;
  /** Ficha técnica pelas chaves do catálogo (colunas + details). */
  spec: SpecValues & {
    rangeKm: number;
    topSpeedKmh: number;
    motorPowerW: number;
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

/** Itens comuns de quem dispensa habilitação (Res. 996, arts. 3º e 4º). */
const LIGHT_VEHICLE_SAFETY = {
  speedIndicator: true,
  bell: true,
  nightSignaling: true,
} satisfies SpecValues;

const stores: DemoStore[] = [
  {
    slug: 'volt-motos',
    name: 'Volt Motos',
    templateKey: 'aurora',
    primaryColor: '#F2780C',
    secondaryColor: '#1C1917',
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
        description:
          'Moto elétrica urbana com bateria removível: carregue em qualquer tomada e rode o dia inteiro sem gastar com combustível.',
        spec: {
          batteryKwh: 3.2,
          rangeKm: 110,
          topSpeedKmh: 85,
          motorPowerW: 3000,
          chargingTimeHours: 6,
          weightKg: 98,
          batteryVoltageV: 72,
          batteryAh: 45,
          batteryChemistry: 'Lítio (Li-ion)',
          batteryCount: 1,
          batteryRemovable: true,
          chargerInfo: 'Bivolt, tomada comum',
          batteryLifeCycles: 1500,
          motorPeakPowerW: 4500,
          torqueNm: 140,
          motorType: 'Cubo traseiro',
          maxGradePercent: 20,
          ridingModes: 'Eco, Normal, Sport',
          wheelSizeIn: 12,
          tires: 'Sem câmara 120/70-12',
          frontBrake: 'Disco hidráulico',
          rearBrake: 'Disco hidráulico',
          brakeAssist: 'CBS (frenagem combinada)',
          frontSuspension: 'Telescópica hidráulica',
          rearSuspension: 'Monoamortecedor',
          maxLoadKg: 180,
          seats: 2,
          lengthCm: 186,
          widthCm: 72,
          heightCm: 112,
          wheelbaseCm: 132,
          seatHeightCm: 78,
          storageLiters: 25,
          wheels: 2,
          display: 'Digital LCD colorido',
          connectivity: 'App com GPS e bloqueio remoto',
          lighting: 'Full LED',
          waterResistance: 'IP67',
          alarm: true,
          reverseGear: true,
          usbCharger: true,
          warrantyMonths: 12,
          batteryWarrantyMonths: 24,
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
        description:
          'Desempenho de moto 150 cc, sem barulho e sem troca de óleo. Duas baterias para quem roda muito.',
        spec: {
          batteryKwh: 5.4,
          rangeKm: 150,
          topSpeedKmh: 110,
          motorPowerW: 5000,
          chargingTimeHours: 7.5,
          weightKg: 125,
          batteryVoltageV: 72,
          batteryAh: 75,
          batteryChemistry: 'Lítio (Li-ion)',
          batteryCount: 2,
          batteryRemovable: true,
          batteryLifeCycles: 2000,
          motorPeakPowerW: 8000,
          torqueNm: 210,
          motorType: 'Central',
          maxGradePercent: 25,
          ridingModes: 'Eco, Sport, Turbo',
          wheelSizeIn: 17,
          tires: 'Sem câmara 110/70-17 e 140/70-17',
          frontBrake: 'Disco hidráulico',
          rearBrake: 'Disco hidráulico',
          brakeAssist: 'ABS',
          frontSuspension: 'Invertida',
          rearSuspension: 'Monoamortecedor ajustável',
          maxLoadKg: 200,
          seats: 2,
          lengthCm: 205,
          widthCm: 78,
          heightCm: 115,
          wheelbaseCm: 140,
          seatHeightCm: 80,
          wheels: 2,
          display: 'TFT 5" colorido',
          connectivity: 'App, Bluetooth e GPS',
          lighting: 'Full LED',
          waterResistance: 'IP67',
          alarm: true,
          reverseGear: true,
          usbCharger: true,
          warrantyMonths: 24,
          batteryWarrantyMonths: 36,
        },
      },
      {
        slug: 'volt-street-2000',
        name: 'Volt Street 2000',
        brand: 'Volt',
        model: 'Street 2000',
        year: 2026,
        category: ProductCategory.SCOOTER,
        price: '12490.00',
        status: ProductStatus.ACTIVE,
        featured: true,
        description:
          'Scooter para o dia a dia, com porta-capacete e bateria removível.',
        spec: {
          batteryKwh: 2.2,
          rangeKm: 80,
          topSpeedKmh: 50,
          motorPowerW: 2000,
          chargingTimeHours: 5,
          weightKg: 78,
          batteryVoltageV: 60,
          batteryAh: 36,
          batteryChemistry: 'Lítio (Li-ion)',
          batteryCount: 1,
          batteryRemovable: true,
          motorPeakPowerW: 3000,
          torqueNm: 110,
          motorType: 'Cubo traseiro',
          maxGradePercent: 15,
          wheelSizeIn: 10,
          tires: 'Sem câmara 3.50-10',
          frontBrake: 'Disco hidráulico',
          rearBrake: 'Tambor',
          brakeAssist: 'CBS (frenagem combinada)',
          maxLoadKg: 150,
          seats: 2,
          lengthCm: 175,
          widthCm: 68,
          heightCm: 110,
          wheelbaseCm: 128,
          seatHeightCm: 76,
          storageLiters: 30,
          wheels: 2,
          display: 'Digital LCD',
          lighting: 'Farol e lanterna em LED',
          waterResistance: 'IP65',
          alarm: true,
          usbCharger: true,
          warrantyMonths: 12,
          batteryWarrantyMonths: 12,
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
          batteryKwh: 1.5,
          rangeKm: 50,
          topSpeedKmh: 32,
          motorPowerW: 1000,
          chargingTimeHours: 4,
          weightKg: 55,
          widthCm: 66,
          wheelbaseCm: 120,
          wheels: 2,
          ...LIGHT_VEHICLE_SAFETY,
        },
      },
    ],
  },
  {
    slug: 'eco-scooters',
    name: 'Eco Scooters',
    templateKey: 'neon',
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
        description:
          'Scooter compacta para trajetos urbanos, leve e econômica.',
        spec: {
          batteryKwh: 2,
          rangeKm: 70,
          topSpeedKmh: 45,
          motorPowerW: 1500,
          chargingTimeHours: 5,
          weightKg: 62,
          batteryVoltageV: 60,
          batteryAh: 32,
          batteryChemistry: 'Lítio (Li-ion)',
          batteryRemovable: true,
          motorType: 'Cubo traseiro',
          wheelSizeIn: 10,
          frontBrake: 'Disco mecânico',
          rearBrake: 'Tambor',
          maxLoadKg: 150,
          seats: 2,
          widthCm: 66,
          wheelbaseCm: 126,
          wheels: 2,
          lighting: 'LED',
          waterResistance: 'IP54',
          warrantyMonths: 12,
          batteryWarrantyMonths: 12,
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
          batteryKwh: 3,
          rangeKm: 90,
          topSpeedKmh: 50,
          motorPowerW: 2000,
          chargingTimeHours: 6,
          weightKg: 80,
          maxLoadKg: 200,
          widthCm: 70,
          wheelbaseCm: 130,
          wheels: 3,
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
        description:
          'Bicicleta elétrica de pedal assistido: pedale sem esforço, sem CNH e sem placa.',
        spec: {
          batteryKwh: 0.5,
          rangeKm: 60,
          topSpeedKmh: 25,
          motorPowerW: 350,
          chargingTimeHours: 4,
          weightKg: 24,
          batteryVoltageV: 36,
          batteryAh: 14,
          batteryChemistry: 'Lítio (Li-ion)',
          batteryRemovable: true,
          motorType: 'Cubo traseiro',
          ridingModes: '5 níveis de assistência',
          wheelSizeIn: 29,
          frontBrake: 'Disco hidráulico',
          rearBrake: 'Disco hidráulico',
          frontSuspension: 'Garfo com trava',
          frameMaterial: 'Alumínio',
          maxLoadKg: 120,
          seats: 1,
          wheels: 2,
          pedalAssist: true,
          hasThrottle: false,
          leftMirror: true,
          ...LIGHT_VEHICLE_SAFETY,
          display: 'LCD no guidão',
          lighting: 'Farol LED integrado',
          waterResistance: 'IPX5',
          warrantyMonths: 12,
          batteryWarrantyMonths: 24,
        },
      },
      {
        slug: 'eco-patinete-p10',
        name: 'Eco Patinete P10',
        brand: 'Eco',
        model: 'P10',
        year: 2026,
        category: ProductCategory.OTHER,
        price: '3290.00',
        status: ProductStatus.ACTIVE,
        featured: true,
        description:
          'Patinete dobrável para a última milha: leve no metrô, no carro e no elevador.',
        spec: {
          batteryKwh: 0.47,
          rangeKm: 40,
          topSpeedKmh: 25,
          motorPowerW: 500,
          chargingTimeHours: 5,
          weightKg: 17,
          batteryVoltageV: 36,
          batteryAh: 13,
          batteryChemistry: 'Lítio (Li-ion)',
          motorType: 'Cubo dianteiro',
          maxGradePercent: 15,
          ridingModes: 'Eco, Drive, Sport',
          wheelSizeIn: 10,
          tires: 'Pneumáticos com câmara',
          frontBrake: 'Disco mecânico',
          rearBrake: 'Disco mecânico',
          brakeAssist: 'Regenerativo',
          frameMaterial: 'Alumínio',
          maxLoadKg: 100,
          seats: 1,
          lengthCm: 113,
          widthCm: 55,
          heightCm: 118,
          wheelbaseCm: 92,
          wheels: 2,
          hasThrottle: true,
          ...LIGHT_VEHICLE_SAFETY,
          display: 'LED no guidão',
          connectivity: 'App com bloqueio',
          waterResistance: 'IPX5',
          foldable: true,
          warrantyMonths: 12,
          batteryWarrantyMonths: 12,
        },
      },
    ],
  },
  {
    slug: 'raio-urbano',
    name: 'Raio Urbano',
    templateKey: 'pulse',
    primaryColor: '#C6F432',
    secondaryColor: '#0A0A0A',
    whatsappNumber: '5531900000003',
    city: 'Belo Horizonte',
    state: 'MG',
    customDomain: 'www.raiourbano.test',
    adminEmail: 'admin@raiourbano.test',
    operatorEmail: 'vendas@raiourbano.test',
    products: [
      {
        slug: 'raio-r1-naked',
        name: 'Raio R1 Naked',
        brand: 'Raio',
        model: 'R1',
        year: 2026,
        category: ProductCategory.MOTORCYCLE,
        price: '32900.00',
        status: ProductStatus.ACTIVE,
        featured: true,
        description:
          'Naked elétrica com torque instantâneo, ABS e conectividade completa.',
        spec: {
          batteryKwh: 7.2,
          rangeKm: 180,
          topSpeedKmh: 120,
          motorPowerW: 8000,
          chargingTimeHours: 4.5,
          weightKg: 140,
          batteryVoltageV: 96,
          batteryAh: 75,
          batteryChemistry: 'Lítio (Li-ion)',
          batteryCount: 1,
          motorPeakPowerW: 12000,
          torqueNm: 260,
          motorType: 'Central',
          maxGradePercent: 30,
          ridingModes: 'Eco, Street, Sport',
          wheelSizeIn: 17,
          frontBrake: 'Disco hidráulico',
          rearBrake: 'Disco hidráulico',
          brakeAssist: 'ABS',
          frontSuspension: 'Invertida ajustável',
          rearSuspension: 'Monoamortecedor',
          maxLoadKg: 190,
          seats: 2,
          widthCm: 80,
          wheelbaseCm: 142,
          seatHeightCm: 81,
          wheels: 2,
          display: 'TFT 7" com espelhamento',
          connectivity: 'App, Bluetooth, GPS e rastreador',
          lighting: 'Full LED com DRL',
          waterResistance: 'IP67',
          alarm: true,
          usbCharger: true,
          warrantyMonths: 36,
          batteryWarrantyMonths: 60,
        },
      },
      {
        slug: 'raio-trail-e',
        name: 'Raio Trail E',
        brand: 'Raio',
        model: 'Trail E',
        year: 2026,
        category: ProductCategory.MOTORCYCLE,
        price: '15900.00',
        status: ProductStatus.ACTIVE,
        description: 'Ciclomotor elétrico com pegada off-road para a cidade.',
        spec: {
          batteryKwh: 2.9,
          rangeKm: 90,
          topSpeedKmh: 50,
          motorPowerW: 4000,
          chargingTimeHours: 5,
          weightKg: 88,
          batteryVoltageV: 72,
          batteryAh: 40,
          batteryChemistry: 'Lítio ferro-fosfato (LiFePO4)',
          batteryRemovable: true,
          torqueNm: 150,
          motorType: 'Lateral (corrente ou correia)',
          maxGradePercent: 28,
          wheelSizeIn: 19,
          tires: 'Misto on/off',
          frontBrake: 'Disco hidráulico',
          rearBrake: 'Disco hidráulico',
          frontSuspension: 'Invertida longa',
          rearSuspension: 'Monoamortecedor',
          maxLoadKg: 150,
          seats: 1,
          widthCm: 78,
          wheelbaseCm: 135,
          wheels: 2,
          display: 'LCD',
          lighting: 'LED',
          waterResistance: 'IP65',
          warrantyMonths: 12,
          batteryWarrantyMonths: 24,
        },
      },
      {
        slug: 'raio-kick-k8',
        name: 'Raio Kick K8',
        brand: 'Raio',
        model: 'K8',
        year: 2026,
        category: ProductCategory.OTHER,
        price: '4590.00',
        status: ProductStatus.ACTIVE,
        featured: true,
        description:
          'Patinete com suspensão dupla e pneus largos para o asfalto irregular.',
        spec: {
          batteryKwh: 0.86,
          rangeKm: 55,
          topSpeedKmh: 32,
          motorPowerW: 800,
          chargingTimeHours: 6,
          weightKg: 25,
          batteryVoltageV: 48,
          batteryAh: 18,
          batteryChemistry: 'Lítio (Li-ion)',
          motorType: 'Cubo traseiro',
          maxGradePercent: 20,
          wheelSizeIn: 10,
          tires: 'Sem câmara off-road',
          frontBrake: 'Disco hidráulico',
          rearBrake: 'Disco hidráulico',
          frontSuspension: 'Dupla mola',
          rearSuspension: 'Dupla mola',
          maxLoadKg: 120,
          seats: 1,
          lengthCm: 120,
          widthCm: 60,
          wheelbaseCm: 98,
          wheels: 2,
          hasThrottle: true,
          ...LIGHT_VEHICLE_SAFETY,
          display: 'LCD colorido',
          lighting: 'LED',
          waterResistance: 'IPX5',
          foldable: true,
          warrantyMonths: 12,
          batteryWarrantyMonths: 12,
        },
      },
      {
        slug: 'raio-fat-bike',
        name: 'Raio Fat Bike',
        brand: 'Raio',
        model: 'Fat',
        year: 2026,
        category: ProductCategory.BICYCLE,
        price: '7290.00',
        status: ProductStatus.ACTIVE,
        description:
          'Fat bike elétrica de pedal assistido: pneus largos, sem CNH e sem placa.',
        spec: {
          batteryKwh: 0.72,
          rangeKm: 70,
          topSpeedKmh: 32,
          motorPowerW: 750,
          chargingTimeHours: 5,
          weightKg: 32,
          batteryVoltageV: 48,
          batteryAh: 15,
          batteryChemistry: 'Lítio (Li-ion)',
          batteryRemovable: true,
          motorType: 'Cubo traseiro',
          ridingModes: '5 níveis de assistência',
          wheelSizeIn: 26,
          tires: 'Fat 26 x 4.0',
          frontBrake: 'Disco hidráulico',
          rearBrake: 'Disco hidráulico',
          frontSuspension: 'Garfo com trava',
          frameMaterial: 'Alumínio',
          maxLoadKg: 130,
          seats: 1,
          wheels: 2,
          pedalAssist: true,
          hasThrottle: false,
          leftMirror: true,
          ...LIGHT_VEHICLE_SAFETY,
          display: 'LCD no guidão',
          lighting: 'Farol LED',
          warrantyMonths: 12,
          batteryWarrantyMonths: 24,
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
    const { spec, price, description, ...data } = p;
    const product = await prisma.product.upsert({
      where: { tenantId_slug: { tenantId, slug: p.slug } },
      update: {},
      create: {
        ...data,
        tenantId,
        price: price === null ? null : new Prisma.Decimal(price),
        description:
          description ??
          `${p.name}: autonomia de ${spec.rangeKm} km e velocidade máxima de ${spec.topSpeedKmh} km/h.`,
      },
    });
    productIds.push(product.id);

    // A ficha da demonstração é reaplicada a cada execução do seed.
    const columns = {
      batteryKwh: decimalOrNull(spec.batteryKwh),
      rangeKm: spec.rangeKm,
      topSpeedKmh: spec.topSpeedKmh,
      motorPowerW: spec.motorPowerW,
      chargingTimeHours: decimalOrNull(spec.chargingTimeHours),
      weightKg: decimalOrNull(spec.weightKg),
    };
    const details = Object.fromEntries(
      Object.entries(spec).filter(([key]) => !isSpecColumn(key)),
    );
    const specData = {
      ...columns,
      details,
      regulatoryClass: classifyVehicle(spec).class,
    };
    await prisma.productSpecification.upsert({
      where: { productId: product.id },
      update: specData,
      create: {
        tenantId,
        productId: product.id,
        ...specData,
        extra: [{ label: 'Revisões', value: 'A cada 3.000 km na loja' }],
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

  await seedConfigurator(tenantId, store, productIds);
  await seedAftersales(tenantId, store, productIds);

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

/** CPF válido a partir de 9 dígitos (dígitos verificadores calculados). */
function cpf(base: string): string {
  const digits = base.split('').map(Number);
  for (const length of [9, 10]) {
    const sum = digits
      .slice(0, length)
      .reduce((acc, d, i) => acc + d * (length + 1 - i), 0);
    const rest = (sum * 10) % 11;
    digits.push(rest === 10 ? 0 : rest);
  }
  return digits.join('');
}

const daysAgo = (days: number) => {
  const date = new Date();
  date.setUTCHours(0, 0, 0, 0);
  date.setUTCDate(date.getUTCDate() - days);
  return date;
};

/**
 * Configurador e plano de manutenção dos veículos de exemplo. Só cria o que
 * ainda não existe: edições feitas no painel são preservadas.
 */
async function seedConfigurator(
  tenantId: string,
  store: DemoStore,
  productIds: string[],
) {
  for (const productId of productIds) {
    const product = await prisma.product.findUniqueOrThrow({
      where: { id: productId },
      select: { specification: { select: { regulatoryClass: true } } },
    });
    const needsPlate =
      product.specification?.regulatoryClass === 'MOPED' ||
      product.specification?.regulatoryClass === 'MOTORCYCLE';

    if (!(await prisma.productColor.count({ where: { productId } }))) {
      await prisma.productColor.createMany({
        data: [
          {
            name: 'Cor da loja',
            hex: store.primaryColor,
            priceDelta: 0,
            isDefault: true,
          },
          { name: 'Grafite fosco', hex: '#374151', priceDelta: 350 },
          { name: 'Branco perolado', hex: '#F3F4F6', priceDelta: 490 },
        ].map((color, position) => ({
          ...color,
          tenantId,
          productId,
          position,
          priceDelta: new Prisma.Decimal(color.priceDelta),
        })),
      });
    }

    if (!(await prisma.productAddon.count({ where: { productId } }))) {
      const addons = [
        {
          kind: AddonKind.ACCESSORY,
          name: 'Baú traseiro 30 L',
          price: '289.90',
        },
        {
          kind: AddonKind.ACCESSORY,
          name: 'Capacete com viseira',
          price: '199.90',
          description: 'Certificado pelo Inmetro.',
        },
        {
          kind: AddonKind.ACCESSORY,
          name: 'Suporte de celular com carregador USB',
          price: '79.90',
        },
        {
          kind: AddonKind.SERVICE,
          serviceType: ServiceType.EXTENDED_WARRANTY,
          name: 'Garantia estendida +12 meses',
          price: '590.00',
          months: 12,
          description: 'Começa quando a garantia de fábrica termina.',
        },
        {
          kind: AddonKind.SERVICE,
          serviceType: ServiceType.MAINTENANCE_PLAN,
          name: 'Plano de revisões (1 ano)',
          price: '390.00',
          months: 12,
          description: 'Revisões do primeiro ano com mão de obra inclusa.',
        },
        ...(needsPlate
          ? [
              {
                kind: AddonKind.SERVICE,
                serviceType: ServiceType.REGISTRATION,
                name: 'Emplacamento e documentação',
                price: '450.00',
              },
            ]
          : []),
      ];
      await prisma.productAddon.createMany({
        data: addons.map((addon, position) => ({
          ...addon,
          tenantId,
          productId,
          position,
          price: new Prisma.Decimal(addon.price),
        })),
      });
    }

    if (!(await prisma.maintenancePlanItem.count({ where: { productId } }))) {
      await prisma.maintenancePlanItem.createMany({
        data: [
          {
            title: 'Revisão de entrega (1.000 km)',
            km: 1000,
            months: 3,
            checklist: [
              'Aperto geral',
              'Freios',
              'Pneus',
              'Atualização do painel',
            ],
            estimatedPrice: '150.00',
          },
          {
            title: 'Revisão 6 meses',
            km: 3000,
            months: 6,
            checklist: ['Bateria', 'Parte elétrica', 'Freios', 'Suspensão'],
            estimatedPrice: '220.00',
          },
          {
            title: 'Revisão anual',
            km: 6000,
            months: 12,
            checklist: [
              'Saúde da bateria',
              'Rolamentos',
              'Freios',
              'Iluminação',
            ],
            estimatedPrice: '320.00',
          },
        ].map((item, position) => ({
          ...item,
          tenantId,
          productId,
          position,
          estimatedPrice: new Prisma.Decimal(item.estimatedPrice),
        })),
      });
    }
  }
}

/**
 * Pós-venda de exemplo: dois clientes com motos, garantias, revisões (uma
 * vencendo, outra atrasada) e uma OS em andamento. Cada cliente só é criado
 * uma vez (pelo CPF).
 */
async function seedAftersales(
  tenantId: string,
  store: DemoStore,
  productIds: string[],
) {
  const index = stores.findIndex((s) => s.slug === store.slug);
  const people = [
    {
      name: `Marina Souza`,
      base: `1234567${index}0`,
      soldDaysAgo: 80,
      phone: '41988880001',
    },
    {
      name: `Rafael Lima`,
      base: `9876543${index}1`,
      soldDaysAgo: 100,
      phone: '41988880002',
    },
  ];
  for (const [i, person] of people.entries()) {
    const productId = productIds[i % productIds.length];
    const product = await prisma.product.findUniqueOrThrow({
      where: { id: productId },
      include: {
        specification: { select: { details: true } },
        maintenance: { orderBy: { position: 'asc' } },
      },
    });
    const details = (product.specification?.details ?? {}) as Record<
      string,
      unknown
    >;
    const months = (key: string) =>
      typeof details[key] === 'number' ? (details[key] as number) : null;
    const document = cpf(person.base.slice(0, 9));
    const existing = await prisma.customer.findUnique({
      where: { tenantId_document: { tenantId, document } },
      include: { sales: { take: 1, select: { id: true } } },
    });
    const created = existing ? null : await createSale();
    const customerId = existing?.id ?? created?.customerId;
    const saleId = existing?.sales[0]?.id ?? created?.id;
    if (i === 1 && customerId && saleId) {
      await ensureServiceOrder(customerId, saleId);
    }

    async function createSale() {
      const customer = await prisma.customer.create({
        data: {
          tenantId,
          name: person.name,
          document,
          email: `${person.name.split(' ')[0].toLowerCase()}@${store.slug}.test`,
          phone: person.phone,
          city: store.city,
          state: store.state,
          consentAt: new Date(),
        },
      });
      const soldAt = daysAgo(person.soldDaysAgo);
      const sale = await prisma.sale.create({
        data: {
          tenantId,
          customerId: customer.id,
          productId,
          vehicleName: product.name,
          colorName: 'Grafite fosco',
          soldAt,
          invoiceNumber: `NF-${1000 + index * 10 + i}`,
          total: product.price ?? new Prisma.Decimal(0),
          plate: i === 0 ? null : `BRA${index}E2${i}`,
        },
      });
      await prisma.warranty.createMany({
        data: planWarranties({
          soldAt,
          vehicleMonths: months('warrantyMonths') ?? 12,
          batteryMonths: months('batteryWarrantyMonths') ?? 24,
        }).map((w) => ({ ...w, tenantId, saleId: sale.id })),
      });
      await prisma.maintenanceSchedule.createMany({
        data: planMaintenance(soldAt, product.maintenance).map((m) => ({
          ...m,
          tenantId,
          saleId: sale.id,
          estimatedPrice: m.estimatedPrice
            ? new Prisma.Decimal(m.estimatedPrice)
            : null,
        })),
      });
      return sale;
    }
  }

  /** OS de exemplo em andamento, uma vez por cliente. */
  async function ensureServiceOrder(customerId: string, saleId: string) {
    const complaint = 'Ruído no freio traseiro e farol piscando.';
    if (
      await prisma.serviceOrder.findFirst({
        where: { tenantId, customerId, complaint },
      })
    ) {
      return;
    }
    {
      await prisma.serviceOrder.create({
        data: {
          tenantId,
          number:
            ((
              await prisma.serviceOrder.aggregate({
                where: { tenantId },
                _max: { number: true },
              })
            )._max.number ?? 0) + 1,
          customerId,
          saleId,
          type: ServiceOrderType.REPAIR,
          status: ServiceOrderStatus.IN_PROGRESS,
          odometerKm: 1840,
          complaint,
          diagnosis:
            'Pastilha traseira gasta; conector do farol com mau contato.',
          items: {
            create: [
              {
                kind: ServiceItemKind.PART,
                description: 'Pastilha de freio traseira',
                quantity: new Prisma.Decimal(1),
                unitPrice: new Prisma.Decimal('89.90'),
                position: 0,
              },
              {
                kind: ServiceItemKind.LABOR,
                description: 'Troca de pastilha e reparo do conector',
                quantity: new Prisma.Decimal('1.5'),
                unitPrice: new Prisma.Decimal('80.00'),
                position: 1,
              },
            ],
          },
        },
      });
    }
  }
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

  for (const store of seedDemoStores ? stores : []) {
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
