-- Configurador da vitrine: cores (com fotos próprias), acessórios e serviços
-- por veículo, e a configuração escolhida congelada no lead.

-- CreateEnum
CREATE TYPE "AddonKind" AS ENUM ('ACCESSORY', 'SERVICE');

-- CreateEnum
CREATE TYPE "ServiceType" AS ENUM ('EXTENDED_WARRANTY', 'REGISTRATION', 'MAINTENANCE_PLAN', 'OTHER');

-- AlterEnum
ALTER TYPE "LeadSource" ADD VALUE 'CONFIGURATOR';

-- AlterTable
ALTER TABLE "leads" ADD COLUMN     "configuration" JSONB;

-- AlterTable
ALTER TABLE "product_images" ADD COLUMN     "colorId" UUID;

-- CreateTable
CREATE TABLE "product_colors" (
    "id" UUID NOT NULL,
    "tenantId" UUID NOT NULL,
    "productId" UUID NOT NULL,
    "name" TEXT NOT NULL,
    "hex" VARCHAR(7) NOT NULL,
    "priceDelta" DECIMAL(12,2) NOT NULL DEFAULT 0,
    "position" INTEGER NOT NULL DEFAULT 0,
    "isDefault" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "product_colors_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "product_addons" (
    "id" UUID NOT NULL,
    "tenantId" UUID NOT NULL,
    "productId" UUID NOT NULL,
    "kind" "AddonKind" NOT NULL,
    "serviceType" "ServiceType",
    "name" TEXT NOT NULL,
    "description" TEXT,
    "price" DECIMAL(12,2) NOT NULL,
    "months" INTEGER,
    "position" INTEGER NOT NULL DEFAULT 0,
    "active" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "product_addons_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "product_colors_tenantId_productId_position_idx" ON "product_colors"("tenantId", "productId", "position");

-- CreateIndex
CREATE UNIQUE INDEX "product_colors_id_tenantId_key" ON "product_colors"("id", "tenantId");

-- CreateIndex
CREATE INDEX "product_addons_tenantId_productId_position_idx" ON "product_addons"("tenantId", "productId", "position");

-- CreateIndex
CREATE UNIQUE INDEX "product_addons_id_tenantId_key" ON "product_addons"("id", "tenantId");

-- CreateIndex
CREATE INDEX "product_images_colorId_idx" ON "product_images"("colorId");

-- AddForeignKey
ALTER TABLE "product_images" ADD CONSTRAINT "product_images_colorId_tenantId_fkey" FOREIGN KEY ("colorId", "tenantId") REFERENCES "product_colors"("id", "tenantId") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "product_colors" ADD CONSTRAINT "product_colors_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "product_colors" ADD CONSTRAINT "product_colors_productId_tenantId_fkey" FOREIGN KEY ("productId", "tenantId") REFERENCES "products"("id", "tenantId") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "product_addons" ADD CONSTRAINT "product_addons_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "product_addons" ADD CONSTRAINT "product_addons_productId_tenantId_fkey" FOREIGN KEY ("productId", "tenantId") REFERENCES "products"("id", "tenantId") ON DELETE CASCADE ON UPDATE CASCADE;


-- Integridade que o Prisma não expressa
ALTER TABLE "product_colors" ADD CONSTRAINT "product_colors_hex_check" CHECK ("hex" ~ '^#[0-9A-Fa-f]{6}$');
ALTER TABLE "product_colors" ADD CONSTRAINT "product_colors_price_delta_check" CHECK ("priceDelta" >= 0);
ALTER TABLE "product_addons" ADD CONSTRAINT "product_addons_price_check" CHECK ("price" >= 0);
ALTER TABLE "product_addons" ADD CONSTRAINT "product_addons_months_check" CHECK ("months" IS NULL OR "months" > 0);
ALTER TABLE "product_addons" ADD CONSTRAINT "product_addons_service_type_check" CHECK ("kind" = 'SERVICE' OR "serviceType" IS NULL);
ALTER TABLE "leads" ADD CONSTRAINT "leads_configuration_object_check" CHECK ("configuration" IS NULL OR jsonb_typeof("configuration") = 'object');
-- No máximo uma cor padrão por veículo.
CREATE UNIQUE INDEX "product_colors_one_default_idx" ON "product_colors"("productId") WHERE "isDefault";
