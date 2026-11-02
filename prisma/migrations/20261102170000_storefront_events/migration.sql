-- CreateEnum
CREATE TYPE "StorefrontEventType" AS ENUM ('WHATSAPP_CLICK');

-- CreateTable
CREATE TABLE "storefront_events" (
    "id" UUID NOT NULL,
    "tenantId" UUID NOT NULL,
    "productId" UUID,
    "type" "StorefrontEventType" NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "storefront_events_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "storefront_events_tenantId_type_createdAt_idx" ON "storefront_events"("tenantId", "type", "createdAt");

-- CreateIndex
CREATE INDEX "storefront_events_productId_idx" ON "storefront_events"("productId");

-- AddForeignKey
ALTER TABLE "storefront_events" ADD CONSTRAINT "storefront_events_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "storefront_events" ADD CONSTRAINT "storefront_events_productId_tenantId_fkey" FOREIGN KEY ("productId", "tenantId") REFERENCES "products"("id", "tenantId") ON DELETE CASCADE ON UPDATE CASCADE;

