/**
 * Enums de domínio compartilhados entre API e frontends.
 *
 * Espelham os enums de prisma/schema.prisma; o teste
 * apps/api/src/database/enums-contract.spec.ts falha se divergirem.
 */

export const UserStatus = {
  INVITED: 'INVITED',
  ACTIVE: 'ACTIVE',
  BLOCKED: 'BLOCKED',
} as const;
export type UserStatus = (typeof UserStatus)[keyof typeof UserStatus];

export const PlatformRole = {
  SUPER_ADMIN: 'SUPER_ADMIN',
} as const;
export type PlatformRole = (typeof PlatformRole)[keyof typeof PlatformRole];

export const MembershipRole = {
  STORE_ADMIN: 'STORE_ADMIN',
  STORE_OPERATOR: 'STORE_OPERATOR',
} as const;
export type MembershipRole =
  (typeof MembershipRole)[keyof typeof MembershipRole];

export const TenantStatus = {
  PENDING: 'PENDING',
  ACTIVE: 'ACTIVE',
  SUSPENDED: 'SUSPENDED',
  CANCELED: 'CANCELED',
} as const;
export type TenantStatus = (typeof TenantStatus)[keyof typeof TenantStatus];

export const TemplateVersionStatus = {
  ACTIVE: 'ACTIVE',
  DEPRECATED: 'DEPRECATED',
} as const;
export type TemplateVersionStatus =
  (typeof TemplateVersionStatus)[keyof typeof TemplateVersionStatus];

export const StorefrontStatus = {
  DRAFT: 'DRAFT',
  READY: 'READY',
  PUBLISHED: 'PUBLISHED',
  UNPUBLISHED: 'UNPUBLISHED',
} as const;
export type StorefrontStatus =
  (typeof StorefrontStatus)[keyof typeof StorefrontStatus];

export const DomainType = {
  SUBDOMAIN: 'SUBDOMAIN',
  CUSTOM: 'CUSTOM',
} as const;
export type DomainType = (typeof DomainType)[keyof typeof DomainType];

export const DomainStatus = {
  PENDING: 'PENDING',
  VERIFYING: 'VERIFYING',
  ACTIVE: 'ACTIVE',
  FAILED: 'FAILED',
  SUSPENDED: 'SUSPENDED',
} as const;
export type DomainStatus = (typeof DomainStatus)[keyof typeof DomainStatus];

export const ProductStatus = {
  DRAFT: 'DRAFT',
  ACTIVE: 'ACTIVE',
  UNAVAILABLE: 'UNAVAILABLE',
  ARCHIVED: 'ARCHIVED',
} as const;
export type ProductStatus = (typeof ProductStatus)[keyof typeof ProductStatus];

export const ProductCategory = {
  MOTORCYCLE: 'MOTORCYCLE',
  SCOOTER: 'SCOOTER',
  BICYCLE: 'BICYCLE',
  OTHER: 'OTHER',
} as const;
export type ProductCategory =
  (typeof ProductCategory)[keyof typeof ProductCategory];

export const ProductCondition = {
  NEW: 'NEW',
  USED: 'USED',
} as const;
export type ProductCondition =
  (typeof ProductCondition)[keyof typeof ProductCondition];

/** Enquadramento na Resolução CONTRAN nº 996/2023 (calculado pela ficha técnica). */
export const RegulatoryClass = {
  EBIKE: 'EBIKE',
  SELF_PROPELLED: 'SELF_PROPELLED',
  MOPED: 'MOPED',
  MOTORCYCLE: 'MOTORCYCLE',
} as const;
export type RegulatoryClass =
  (typeof RegulatoryClass)[keyof typeof RegulatoryClass];

export const LeadStatus = {
  NEW: 'NEW',
  CONTACTED: 'CONTACTED',
  NEGOTIATING: 'NEGOTIATING',
  CONVERTED: 'CONVERTED',
  LOST: 'LOST',
} as const;
export type LeadStatus = (typeof LeadStatus)[keyof typeof LeadStatus];

export const LeadSource = {
  CONTACT_FORM: 'CONTACT_FORM',
  PRODUCT_PAGE: 'PRODUCT_PAGE',
} as const;
export type LeadSource = (typeof LeadSource)[keyof typeof LeadSource];

export const SubscriptionStatus = {
  TRIAL: 'TRIAL',
  ACTIVE: 'ACTIVE',
  SUSPENDED: 'SUSPENDED',
  CANCELED: 'CANCELED',
} as const;
export type SubscriptionStatus =
  (typeof SubscriptionStatus)[keyof typeof SubscriptionStatus];

export const StorefrontEventType = {
  WHATSAPP_CLICK: 'WHATSAPP_CLICK',
} as const;
export type StorefrontEventType =
  (typeof StorefrontEventType)[keyof typeof StorefrontEventType];
