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
  CONFIGURATOR: 'CONFIGURATOR',
} as const;
export type LeadSource = (typeof LeadSource)[keyof typeof LeadSource];

export const AddonKind = {
  ACCESSORY: 'ACCESSORY',
  SERVICE: 'SERVICE',
} as const;
export type AddonKind = (typeof AddonKind)[keyof typeof AddonKind];

export const ServiceType = {
  EXTENDED_WARRANTY: 'EXTENDED_WARRANTY',
  REGISTRATION: 'REGISTRATION',
  MAINTENANCE_PLAN: 'MAINTENANCE_PLAN',
  OTHER: 'OTHER',
} as const;
export type ServiceType = (typeof ServiceType)[keyof typeof ServiceType];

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

export const WarrantyKind = {
  VEHICLE: 'VEHICLE',
  BATTERY: 'BATTERY',
  EXTENDED: 'EXTENDED',
} as const;
export type WarrantyKind = (typeof WarrantyKind)[keyof typeof WarrantyKind];

export const WarrantyClaimStatus = {
  OPEN: 'OPEN',
  APPROVED: 'APPROVED',
  DENIED: 'DENIED',
  DONE: 'DONE',
} as const;
export type WarrantyClaimStatus =
  (typeof WarrantyClaimStatus)[keyof typeof WarrantyClaimStatus];

export const MaintenanceStatus = {
  PENDING: 'PENDING',
  REQUESTED: 'REQUESTED',
  SCHEDULED: 'SCHEDULED',
  DONE: 'DONE',
  MISSED: 'MISSED',
} as const;
export type MaintenanceStatus =
  (typeof MaintenanceStatus)[keyof typeof MaintenanceStatus];

export const ServiceOrderType = {
  MAINTENANCE: 'MAINTENANCE',
  WARRANTY: 'WARRANTY',
  REPAIR: 'REPAIR',
} as const;
export type ServiceOrderType =
  (typeof ServiceOrderType)[keyof typeof ServiceOrderType];

export const ServiceOrderStatus = {
  OPEN: 'OPEN',
  IN_PROGRESS: 'IN_PROGRESS',
  WAITING_PARTS: 'WAITING_PARTS',
  READY: 'READY',
  DELIVERED: 'DELIVERED',
  CANCELED: 'CANCELED',
} as const;
export type ServiceOrderStatus =
  (typeof ServiceOrderStatus)[keyof typeof ServiceOrderStatus];

export const ServiceItemKind = {
  PART: 'PART',
  LABOR: 'LABOR',
} as const;
export type ServiceItemKind =
  (typeof ServiceItemKind)[keyof typeof ServiceItemKind];

export const ReminderChannel = {
  EMAIL: 'EMAIL',
  WHATSAPP: 'WHATSAPP',
} as const;
export type ReminderChannel =
  (typeof ReminderChannel)[keyof typeof ReminderChannel];
