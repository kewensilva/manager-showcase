-- Pós-venda: clientes, vendas, garantias e acionamentos, plano de manutenção
-- preventiva e agenda de revisões, ordens de serviço e log de lembretes.


-- CreateEnum
CREATE TYPE "WarrantyKind" AS ENUM ('VEHICLE', 'BATTERY', 'EXTENDED');

-- CreateEnum
CREATE TYPE "WarrantyClaimStatus" AS ENUM ('OPEN', 'APPROVED', 'DENIED', 'DONE');

-- CreateEnum
CREATE TYPE "MaintenanceStatus" AS ENUM ('PENDING', 'REQUESTED', 'SCHEDULED', 'DONE', 'MISSED');

-- CreateEnum
CREATE TYPE "ServiceOrderType" AS ENUM ('MAINTENANCE', 'WARRANTY', 'REPAIR');

-- CreateEnum
CREATE TYPE "ServiceOrderStatus" AS ENUM ('OPEN', 'IN_PROGRESS', 'WAITING_PARTS', 'READY', 'DELIVERED', 'CANCELED');

-- CreateEnum
CREATE TYPE "ServiceItemKind" AS ENUM ('PART', 'LABOR');

-- CreateEnum
CREATE TYPE "ReminderChannel" AS ENUM ('EMAIL', 'WHATSAPP');

-- CreateTable
CREATE TABLE "customers" (
    "id" UUID NOT NULL,
    "tenantId" UUID NOT NULL,
    "name" TEXT NOT NULL,
    "document" VARCHAR(11) NOT NULL,
    "email" TEXT,
    "phone" TEXT,
    "birthDate" DATE,
    "addressLine" TEXT,
    "city" TEXT,
    "state" VARCHAR(2),
    "postalCode" TEXT,
    "notes" TEXT,
    "consentAt" TIMESTAMP(3) NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "customers_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "sales" (
    "id" UUID NOT NULL,
    "tenantId" UUID NOT NULL,
    "customerId" UUID NOT NULL,
    "productId" UUID,
    "leadId" UUID,
    "vehicleName" TEXT NOT NULL,
    "colorName" TEXT,
    "configuration" JSONB,
    "vin" TEXT,
    "plate" TEXT,
    "batterySerial" TEXT,
    "soldAt" DATE NOT NULL,
    "invoiceNumber" TEXT,
    "total" DECIMAL(12,2) NOT NULL,
    "notes" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "sales_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "warranties" (
    "id" UUID NOT NULL,
    "tenantId" UUID NOT NULL,
    "saleId" UUID NOT NULL,
    "kind" "WarrantyKind" NOT NULL,
    "startsAt" DATE NOT NULL,
    "endsAt" DATE NOT NULL,
    "description" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "warranties_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "warranty_claims" (
    "id" UUID NOT NULL,
    "tenantId" UUID NOT NULL,
    "warrantyId" UUID NOT NULL,
    "description" TEXT NOT NULL,
    "status" "WarrantyClaimStatus" NOT NULL DEFAULT 'OPEN',
    "resolution" TEXT,
    "serviceOrderId" UUID,
    "openedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "closedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "warranty_claims_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "maintenance_plan_items" (
    "id" UUID NOT NULL,
    "tenantId" UUID NOT NULL,
    "productId" UUID NOT NULL,
    "title" TEXT NOT NULL,
    "km" INTEGER,
    "months" INTEGER,
    "checklist" JSONB NOT NULL DEFAULT '[]',
    "estimatedPrice" DECIMAL(12,2),
    "position" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "maintenance_plan_items_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "maintenance_schedules" (
    "id" UUID NOT NULL,
    "tenantId" UUID NOT NULL,
    "saleId" UUID NOT NULL,
    "title" TEXT NOT NULL,
    "dueAt" DATE,
    "dueKm" INTEGER,
    "checklist" JSONB NOT NULL DEFAULT '[]',
    "estimatedPrice" DECIMAL(12,2),
    "status" "MaintenanceStatus" NOT NULL DEFAULT 'PENDING',
    "requestedAt" TIMESTAMP(3),
    "scheduledFor" TIMESTAMP(3),
    "doneAt" TIMESTAMP(3),
    "serviceOrderId" UUID,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "maintenance_schedules_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "service_orders" (
    "id" UUID NOT NULL,
    "tenantId" UUID NOT NULL,
    "number" INTEGER NOT NULL,
    "customerId" UUID NOT NULL,
    "saleId" UUID,
    "type" "ServiceOrderType" NOT NULL,
    "status" "ServiceOrderStatus" NOT NULL DEFAULT 'OPEN',
    "odometerKm" INTEGER,
    "complaint" TEXT NOT NULL,
    "diagnosis" TEXT,
    "notes" TEXT,
    "openedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "readyAt" TIMESTAMP(3),
    "deliveredAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "service_orders_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "service_order_items" (
    "id" UUID NOT NULL,
    "tenantId" UUID NOT NULL,
    "serviceOrderId" UUID NOT NULL,
    "kind" "ServiceItemKind" NOT NULL,
    "description" TEXT NOT NULL,
    "quantity" DECIMAL(10,2) NOT NULL,
    "unitPrice" DECIMAL(12,2) NOT NULL,
    "position" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "service_order_items_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "reminder_logs" (
    "id" UUID NOT NULL,
    "tenantId" UUID NOT NULL,
    "scheduleId" UUID NOT NULL,
    "channel" "ReminderChannel" NOT NULL,
    "stage" TEXT NOT NULL,
    "sentById" UUID,
    "sentAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "reminder_logs_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "customers_tenantId_name_idx" ON "customers"("tenantId", "name");

-- CreateIndex
CREATE UNIQUE INDEX "customers_tenantId_document_key" ON "customers"("tenantId", "document");

-- CreateIndex
CREATE UNIQUE INDEX "customers_id_tenantId_key" ON "customers"("id", "tenantId");

-- CreateIndex
CREATE INDEX "sales_tenantId_soldAt_idx" ON "sales"("tenantId", "soldAt");

-- CreateIndex
CREATE INDEX "sales_tenantId_customerId_idx" ON "sales"("tenantId", "customerId");

-- CreateIndex
CREATE UNIQUE INDEX "sales_id_tenantId_key" ON "sales"("id", "tenantId");

-- CreateIndex
CREATE UNIQUE INDEX "sales_tenantId_vin_key" ON "sales"("tenantId", "vin");

-- CreateIndex
CREATE INDEX "warranties_tenantId_endsAt_idx" ON "warranties"("tenantId", "endsAt");

-- CreateIndex
CREATE UNIQUE INDEX "warranties_id_tenantId_key" ON "warranties"("id", "tenantId");

-- CreateIndex
CREATE INDEX "warranty_claims_tenantId_status_idx" ON "warranty_claims"("tenantId", "status");

-- CreateIndex
CREATE INDEX "maintenance_plan_items_tenantId_productId_position_idx" ON "maintenance_plan_items"("tenantId", "productId", "position");

-- CreateIndex
CREATE INDEX "maintenance_schedules_tenantId_status_dueAt_idx" ON "maintenance_schedules"("tenantId", "status", "dueAt");

-- CreateIndex
CREATE INDEX "maintenance_schedules_saleId_idx" ON "maintenance_schedules"("saleId");

-- CreateIndex
CREATE UNIQUE INDEX "maintenance_schedules_id_tenantId_key" ON "maintenance_schedules"("id", "tenantId");

-- CreateIndex
CREATE INDEX "service_orders_tenantId_status_idx" ON "service_orders"("tenantId", "status");

-- CreateIndex
CREATE INDEX "service_orders_tenantId_customerId_idx" ON "service_orders"("tenantId", "customerId");

-- CreateIndex
CREATE UNIQUE INDEX "service_orders_tenantId_number_key" ON "service_orders"("tenantId", "number");

-- CreateIndex
CREATE UNIQUE INDEX "service_orders_id_tenantId_key" ON "service_orders"("id", "tenantId");

-- CreateIndex
CREATE INDEX "service_order_items_serviceOrderId_idx" ON "service_order_items"("serviceOrderId");

-- CreateIndex
CREATE UNIQUE INDEX "reminder_logs_scheduleId_channel_stage_key" ON "reminder_logs"("scheduleId", "channel", "stage");

-- AddForeignKey
ALTER TABLE "customers" ADD CONSTRAINT "customers_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "sales" ADD CONSTRAINT "sales_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "sales" ADD CONSTRAINT "sales_customerId_tenantId_fkey" FOREIGN KEY ("customerId", "tenantId") REFERENCES "customers"("id", "tenantId") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "sales" ADD CONSTRAINT "sales_productId_tenantId_fkey" FOREIGN KEY ("productId", "tenantId") REFERENCES "products"("id", "tenantId") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "warranties" ADD CONSTRAINT "warranties_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "warranties" ADD CONSTRAINT "warranties_saleId_tenantId_fkey" FOREIGN KEY ("saleId", "tenantId") REFERENCES "sales"("id", "tenantId") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "warranty_claims" ADD CONSTRAINT "warranty_claims_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "warranty_claims" ADD CONSTRAINT "warranty_claims_warrantyId_tenantId_fkey" FOREIGN KEY ("warrantyId", "tenantId") REFERENCES "warranties"("id", "tenantId") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "warranty_claims" ADD CONSTRAINT "warranty_claims_serviceOrderId_tenantId_fkey" FOREIGN KEY ("serviceOrderId", "tenantId") REFERENCES "service_orders"("id", "tenantId") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "maintenance_plan_items" ADD CONSTRAINT "maintenance_plan_items_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "maintenance_plan_items" ADD CONSTRAINT "maintenance_plan_items_productId_tenantId_fkey" FOREIGN KEY ("productId", "tenantId") REFERENCES "products"("id", "tenantId") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "maintenance_schedules" ADD CONSTRAINT "maintenance_schedules_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "maintenance_schedules" ADD CONSTRAINT "maintenance_schedules_saleId_tenantId_fkey" FOREIGN KEY ("saleId", "tenantId") REFERENCES "sales"("id", "tenantId") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "maintenance_schedules" ADD CONSTRAINT "maintenance_schedules_serviceOrderId_tenantId_fkey" FOREIGN KEY ("serviceOrderId", "tenantId") REFERENCES "service_orders"("id", "tenantId") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "service_orders" ADD CONSTRAINT "service_orders_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "service_orders" ADD CONSTRAINT "service_orders_customerId_tenantId_fkey" FOREIGN KEY ("customerId", "tenantId") REFERENCES "customers"("id", "tenantId") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "service_orders" ADD CONSTRAINT "service_orders_saleId_tenantId_fkey" FOREIGN KEY ("saleId", "tenantId") REFERENCES "sales"("id", "tenantId") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "service_order_items" ADD CONSTRAINT "service_order_items_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "service_order_items" ADD CONSTRAINT "service_order_items_serviceOrderId_tenantId_fkey" FOREIGN KEY ("serviceOrderId", "tenantId") REFERENCES "service_orders"("id", "tenantId") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "reminder_logs" ADD CONSTRAINT "reminder_logs_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "reminder_logs" ADD CONSTRAINT "reminder_logs_scheduleId_tenantId_fkey" FOREIGN KEY ("scheduleId", "tenantId") REFERENCES "maintenance_schedules"("id", "tenantId") ON DELETE CASCADE ON UPDATE CASCADE;


-- Integridade que o Prisma não expressa
ALTER TABLE "customers" ADD CONSTRAINT "customers_document_check" CHECK ("document" ~ '^[0-9]{11}$');
ALTER TABLE "sales" ADD CONSTRAINT "sales_total_check" CHECK ("total" >= 0);
ALTER TABLE "sales" ADD CONSTRAINT "sales_configuration_object_check" CHECK ("configuration" IS NULL OR jsonb_typeof("configuration") = 'object');
ALTER TABLE "warranties" ADD CONSTRAINT "warranties_period_check" CHECK ("endsAt" >= "startsAt");
ALTER TABLE "maintenance_plan_items" ADD CONSTRAINT "maintenance_plan_items_when_check" CHECK ("km" IS NOT NULL OR "months" IS NOT NULL);
ALTER TABLE "maintenance_plan_items" ADD CONSTRAINT "maintenance_plan_items_checklist_check" CHECK (jsonb_typeof("checklist") = 'array');
ALTER TABLE "maintenance_schedules" ADD CONSTRAINT "maintenance_schedules_checklist_check" CHECK (jsonb_typeof("checklist") = 'array');
ALTER TABLE "service_orders" ADD CONSTRAINT "service_orders_number_check" CHECK ("number" > 0);
ALTER TABLE "service_order_items" ADD CONSTRAINT "service_order_items_values_check" CHECK ("quantity" > 0 AND "unitPrice" >= 0);
