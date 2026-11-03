-- Ficha técnica detalhada e enquadramento na Resolução CONTRAN 996/2023.
CREATE TYPE "RegulatoryClass" AS ENUM ('EBIKE', 'SELF_PROPELLED', 'MOPED', 'MOTORCYCLE');

ALTER TABLE "product_specifications"
  ADD COLUMN "details" JSONB NOT NULL DEFAULT '{}',
  ADD COLUMN "regulatoryClass" "RegulatoryClass";

ALTER TABLE "product_specifications"
  ADD CONSTRAINT "product_specifications_details_object"
  CHECK (jsonb_typeof("details") = 'object');

CREATE INDEX "product_specifications_tenantId_regulatoryClass_idx"
  ON "product_specifications"("tenantId", "regulatoryClass");

-- Novos templates de vitrine (os antigos continuam disponíveis).
INSERT INTO "templates" ("id", "key", "name", "description", "isActive", "createdAt", "updatedAt")
VALUES
  (gen_random_uuid(), 'aurora', 'Aurora', 'Claro e luminoso: veículo em destaque, números de autonomia, test ride e comparador.', true, now(), now()),
  (gen_random_uuid(), 'neon', 'Neon', 'Escuro com cor vibrante: categorias em blocos e grade de ofertas.', true, now(), now()),
  (gen_random_uuid(), 'pulse', 'Pulso', 'Escuro e tipográfico: busca em destaque, populares e categorias com imagem.', true, now(), now())
ON CONFLICT ("key") DO NOTHING;

INSERT INTO "template_versions" ("id", "templateId", "version", "status", "configSchema", "releaseNotes", "createdAt")
SELECT gen_random_uuid(), t."id", 1, 'ACTIVE',
  '{"type":"object","properties":{"showFeaturedSection":{"type":"boolean","default":true}}}'::jsonb,
  'Versão inicial.', now()
FROM "templates" t
WHERE t."key" IN ('aurora', 'neon', 'pulse')
ON CONFLICT ("templateId", "version") DO NOTHING;
