import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { API_BASE_URL } from '@manager-showcase/admin/auth';
import type {
  DomainStatus,
  DomainType,
  MembershipRole,
  PlatformRole,
  StorefrontStatus,
  SubscriptionStatus,
  TemplateVersionStatus,
  TenantStatus,
  UserStatus,
} from '@manager-showcase/shared/contracts';
import { firstValueFrom } from 'rxjs';

export interface Page<T> {
  items: T[];
  total: number;
  page: number;
  pageSize: number;
}

export interface TenantSummary {
  id: string;
  slug: string;
  name: string;
  status: TenantStatus;
  createdAt: string;
  primaryHostname: string | null;
  storefrontStatus: StorefrontStatus | null;
  template: { name: string; version: number } | null;
  counts: { products: number; leads: number; memberships: number };
}

export interface TemplateVersion {
  id: string;
  version: number;
  status: TemplateVersionStatus;
  releaseNotes: string | null;
}

export interface Template {
  id: string;
  key: string;
  name: string;
  description: string | null;
  isActive: boolean;
  versions: TemplateVersion[];
}

export interface Theme {
  displayName: string;
  primaryColor: string;
  secondaryColor: string;
  logoKey: string | null;
  bannerKey: string | null;
  faviconKey: string | null;
  logoUrl: string | null;
  bannerUrl: string | null;
  faviconUrl: string | null;
  settings: Record<string, unknown>;
}

export interface StoreSettings {
  whatsappNumber: string | null;
  phone: string | null;
  email: string | null;
  about: string | null;
  addressLine: string | null;
  city: string | null;
  state: string | null;
  postalCode: string | null;
}

export interface Domain {
  id: string;
  hostname: string;
  type: DomainType;
  status: DomainStatus;
  isPrimary: boolean;
  verificationToken: string | null;
  failureReason?: string | null;
  lastCheckedAt?: string | null;
}

export interface DnsRecord {
  type: 'TXT' | 'CNAME' | 'A';
  /** Nome completo do registro. */
  name: string;
  /** Parte antes da zona; vazia no domínio raiz. */
  host: string;
  value: string;
}

/** Domínio com instruções de DNS (só domínios próprios têm `dns`). */
export interface ManagedDomain extends Domain {
  dns: { zone: string; txt: DnsRecord; target: DnsRecord } | null;
}

export interface Publication {
  status: StorefrontStatus;
  publishedAt: string | null;
  ready: boolean;
  items: { key: string; label: string; ok: boolean; required: boolean }[];
}

export interface Plan {
  id: string;
  code: string;
  name: string;
  description: string | null;
  maxProducts: number | null;
  maxUsers: number | null;
  priceMonthly: string;
}

export interface Subscription {
  id: string;
  status: SubscriptionStatus;
  startsAt: string;
  endsAt: string | null;
  notes: string | null;
  plan: Plan;
}

export interface TenantDetail {
  id: string;
  slug: string;
  name: string;
  legalName: string | null;
  document: string | null;
  status: TenantStatus;
  createdAt: string;
  suspendedAt: string | null;
  storefront: {
    status: StorefrontStatus;
    seoTitle: string | null;
    seoDescription: string | null;
    templateVersionId: string | null;
    templateVersion: (TemplateVersion & { template: Template }) | null;
  } | null;
  theme: Theme | null;
  settings: StoreSettings | null;
  domains: Domain[];
  subscription: Subscription | null;
  counts: { products: number; leads: number; memberships: number };
}

export interface UserSummary {
  id: string;
  email: string;
  name: string;
  status: UserStatus;
  platformRole: PlatformRole | null;
  lastLoginAt: string | null;
  createdAt: string;
}

export interface Members {
  memberships: { role: MembershipRole; createdAt: string; user: UserSummary }[];
  invites: {
    id: string;
    email: string;
    role: MembershipRole;
    expiresAt: string;
  }[];
}

export interface UserWithMemberships extends UserSummary {
  memberships: {
    role: MembershipRole;
    tenant: { id: string; name: string; slug: string };
  }[];
}

export interface AuditEntry {
  id: string;
  action: string;
  entityType: string;
  entityId: string | null;
  metadata: Record<string, unknown>;
  ip: string | null;
  createdAt: string;
  actor: { id?: string; email: string; name: string } | null;
  tenant: { id?: string; name: string; slug?: string } | null;
}

export interface Dashboard {
  tenants: Record<TenantStatus, number>;
  publishedStorefronts: number;
  activeProducts: number;
  leadsLast30Days: number;
  newLeads: number;
  recentActivity: AuditEntry[];
}

export interface PresignedUpload {
  key: string;
  uploadUrl: string;
  headers: Record<string, string>;
  publicUrl: string;
}

export type ThemeInput = Pick<
  Theme,
  | 'displayName'
  | 'primaryColor'
  | 'secondaryColor'
  | 'logoKey'
  | 'bannerKey'
  | 'faviconKey'
>;

type Query = Record<string, string | number | undefined | null>;

function params(query: Query): HttpParams {
  let result = new HttpParams();
  for (const [key, value] of Object.entries(query)) {
    if (value !== undefined && value !== null && value !== '') {
      result = result.set(key, String(value));
    }
  }
  return result;
}

/** Cliente das rotas /admin da API. */
@Injectable({ providedIn: 'root' })
export class AdminApi {
  private readonly http = inject(HttpClient);
  private readonly base = `${inject(API_BASE_URL)}/admin`;

  private get<T>(path: string, query: Query = {}) {
    return firstValueFrom(
      this.http.get<T>(`${this.base}${path}`, { params: params(query) }),
    );
  }

  private send<T>(
    method: 'POST' | 'PUT' | 'PATCH' | 'DELETE',
    path: string,
    body?: unknown,
  ) {
    return firstValueFrom(
      this.http.request<T>(method, `${this.base}${path}`, { body }),
    );
  }

  dashboard() {
    return this.get<Dashboard>('/dashboard');
  }

  templates() {
    return this.get<Template[]>('/templates');
  }

  plans() {
    return this.get<Plan[]>('/plans');
  }

  tenants(query: {
    page: number;
    pageSize: number;
    search?: string;
    status?: string;
  }) {
    return this.get<Page<TenantSummary>>('/tenants', query);
  }

  tenant(id: string) {
    return this.get<TenantDetail>(`/tenants/${id}`);
  }

  createTenant(body: {
    name: string;
    slug?: string;
    legalName?: string;
    document?: string;
  }) {
    return this.send<{ id: string; slug: string }>('POST', '/tenants', body);
  }

  updateTenant(
    id: string,
    body: { name?: string; legalName?: string; document?: string },
  ) {
    return this.send<TenantDetail>('PATCH', `/tenants/${id}`, body);
  }

  updateTenantStatus(id: string, status: TenantStatus) {
    return this.send<TenantDetail>('PATCH', `/tenants/${id}/status`, {
      status,
    });
  }

  updateStorefront(
    id: string,
    body: {
      templateVersionId: string;
      seoTitle?: string;
      seoDescription?: string;
    },
  ) {
    return this.send('PUT', `/tenants/${id}/storefront`, body);
  }

  // ─── Domínios e publicação ──────────────────────────────────────────────

  domains(id: string) {
    return this.get<ManagedDomain[]>(`/tenants/${id}/domains`);
  }

  addDomain(id: string, hostname: string) {
    return this.send<ManagedDomain>('POST', `/tenants/${id}/domains`, {
      hostname,
    });
  }

  verifyDomain(id: string, domainId: string) {
    return this.send<ManagedDomain>(
      'POST',
      `/tenants/${id}/domains/${domainId}/verify`,
    );
  }

  setPrimaryDomain(id: string, domainId: string) {
    return this.send<ManagedDomain[]>(
      'POST',
      `/tenants/${id}/domains/${domainId}/primary`,
    );
  }

  removeDomain(id: string, domainId: string) {
    return this.send('DELETE', `/tenants/${id}/domains/${domainId}`);
  }

  publication(id: string) {
    return this.get<Publication>(`/tenants/${id}/publication`);
  }

  publish(id: string) {
    return this.send<Publication>('POST', `/tenants/${id}/storefront/publish`);
  }

  unpublish(id: string) {
    return this.send<Publication>(
      'POST',
      `/tenants/${id}/storefront/unpublish`,
    );
  }

  updateTheme(id: string, body: ThemeInput) {
    return this.send<Theme>('PUT', `/tenants/${id}/theme`, body);
  }

  presignThemeUpload(
    id: string,
    kind: 'logo' | 'banner' | 'favicon',
    contentType: string,
  ) {
    return this.send<PresignedUpload>('POST', `/tenants/${id}/theme/uploads`, {
      kind,
      contentType,
    });
  }

  /** Envia o arquivo direto ao storage pela URL pré-assinada. */
  async uploadFile(upload: PresignedUpload, file: File): Promise<void> {
    const response = await fetch(upload.uploadUrl, {
      method: 'PUT',
      headers: upload.headers,
      body: file,
    });
    if (!response.ok) throw new Error('Falha no envio do arquivo');
  }

  updateSettings(id: string, body: Partial<StoreSettings>) {
    return this.send<StoreSettings>('PUT', `/tenants/${id}/settings`, body);
  }

  updateSubscription(
    id: string,
    body: {
      planId: string;
      status: 'TRIAL' | 'ACTIVE';
      endsAt?: string;
      notes?: string;
    },
  ) {
    return this.send<Subscription>('PUT', `/tenants/${id}/subscription`, body);
  }

  members(id: string) {
    return this.get<Members>(`/tenants/${id}/members`);
  }

  inviteMember(id: string, email: string, role: MembershipRole) {
    return this.send('POST', `/tenants/${id}/invites`, { email, role });
  }

  revokeInvite(id: string, inviteId: string) {
    return this.send('DELETE', `/tenants/${id}/invites/${inviteId}`);
  }

  removeMember(id: string, userId: string) {
    return this.send('DELETE', `/tenants/${id}/members/${userId}`);
  }

  users(query: { page: number; pageSize: number; search?: string }) {
    return this.get<Page<UserWithMemberships>>('/users', query);
  }

  updateUserStatus(id: string, status: 'ACTIVE' | 'BLOCKED') {
    return this.send<UserSummary>('PATCH', `/users/${id}/status`, { status });
  }

  invitePlatformAdmin(email: string) {
    return this.send('POST', '/invites', { email });
  }

  auditLogs(query: {
    page: number;
    pageSize: number;
    tenantId?: string;
    action?: string;
  }) {
    return this.get<Page<AuditEntry>>('/audit-logs', query);
  }
}
