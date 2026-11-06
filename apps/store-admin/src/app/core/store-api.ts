import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { API_BASE_URL } from '@manager-showcase/admin/auth';
import type { StoreSettings } from '@manager-showcase/admin/ui';
import type {
  AddonKind,
  ConfigurationSnapshot,
  LeadSource,
  LeadStatus,
  MembershipRole,
  ProductCategory,
  ProductCondition,
  ProductStatus,
  RegulatoryClass,
  ServiceType,
  StorefrontStatus,
  TenantStatus,
  UserStatus,
} from '@manager-showcase/shared/contracts';
import type { SpecKey, SpecValues } from '@manager-showcase/shared/vehicle';
import { firstValueFrom } from 'rxjs';

export interface Page<T> {
  items: T[];
  total: number;
  page: number;
  pageSize: number;
}

export interface ProductSummary {
  id: string;
  slug: string;
  name: string;
  brand: string | null;
  status: ProductStatus;
  category: ProductCategory;
  price: string | null;
  featured: boolean;
  updatedAt: string;
  coverUrl: string | null;
  imagesCount: number;
  leadsCount: number;
}

export interface ProductImage {
  id: string;
  storageKey: string;
  url: string;
  altText: string | null;
  position: number;
  /** Cor do configurador; nulo = foto geral. */
  colorId: string | null;
}

export interface ProductColor {
  id: string;
  name: string;
  hex: string;
  priceDelta: string;
  isDefault: boolean;
  position: number;
}

export interface ProductAddon {
  id: string;
  kind: AddonKind;
  serviceType: ServiceType | null;
  name: string;
  description: string | null;
  price: string;
  months: number | null;
  active: boolean;
  position: number;
}

export interface CustomizationInput {
  colors: {
    id?: string;
    name: string;
    hex: string;
    priceDelta: number;
    isDefault: boolean;
  }[];
  addons: {
    id?: string;
    kind: AddonKind;
    serviceType: ServiceType | null;
    name: string;
    description: string | null;
    price: number;
    months: number | null;
    active: boolean;
  }[];
}

export interface Specification {
  batteryKwh: string | null;
  rangeKm: number | null;
  topSpeedKmh: number | null;
  motorPowerW: number | null;
  chargingTimeHours: string | null;
  weightKg: string | null;
  /** Demais campos da ficha (catálogo de @manager-showcase/shared/vehicle). */
  details: SpecValues;
  regulatoryClass: RegulatoryClass | null;
  extra: { label: string; value: string }[];
}

export interface ProductDetail {
  id: string;
  slug: string;
  name: string;
  brand: string | null;
  model: string | null;
  year: number | null;
  category: ProductCategory;
  condition: ProductCondition;
  price: string | null;
  description: string | null;
  status: ProductStatus;
  featured: boolean;
  updatedAt: string;
  images: ProductImage[];
  specification: Specification | null;
  colors: ProductColor[];
  addons: ProductAddon[];
}

export interface SpecificationInput {
  batteryKwh?: number | null;
  rangeKm?: number | null;
  topSpeedKmh?: number | null;
  motorPowerW?: number | null;
  chargingTimeHours?: number | null;
  weightKg?: number | null;
  details?: Partial<Record<SpecKey, number | boolean | string | null>>;
  extra?: { label: string; value: string }[];
}

export interface ProductInput {
  name: string;
  slug?: string;
  brand: string | null;
  model: string | null;
  year: number | null;
  category: ProductCategory;
  condition: ProductCondition;
  price: number | null;
  description: string | null;
  featured: boolean;
  specification: SpecificationInput;
}

export interface Lead {
  id: string;
  name: string;
  email: string | null;
  phone: string | null;
  message: string | null;
  status: LeadStatus;
  source: LeadSource;
  /** Configuração congelada, quando o lead veio do configurador. */
  configuration: ConfigurationSnapshot | null;
  createdAt: string;
  product: { id: string; name: string; slug: string } | null;
}

export interface LeadPage extends Page<Lead> {
  byStatus: Record<LeadStatus, number>;
}

export interface Overview {
  store: { name: string; slug: string; status: TenantStatus };
  storefront: {
    status: StorefrontStatus | null;
    template: string | null;
    url: string | null;
  };
  plan: {
    planName: string | null;
    maxProducts: number | null;
    maxUsers: number | null;
    products: number;
    users: number;
  };
  products: Record<ProductStatus, number>;
  leads: { new: number; last30Days: number };
  whatsappClicksLast30Days: number;
  recentLeads: (Lead & { product: { name: string } | null })[];
}

export interface Team {
  members: {
    role: MembershipRole;
    createdAt: string;
    user: {
      id: string;
      name: string;
      email: string;
      status: UserStatus;
      lastLoginAt: string | null;
    };
  }[];
  invites: {
    id: string;
    email: string;
    role: MembershipRole;
    expiresAt: string;
  }[];
}

export interface PresignedUpload {
  key: string;
  uploadUrl: string;
  headers: Record<string, string>;
}

type Query = Record<string, string | number | undefined | null>;

/** Cliente das rotas /store da API (loja ativa da sessão). */
@Injectable({ providedIn: 'root' })
export class StoreApi {
  private readonly http = inject(HttpClient);
  private readonly base = `${inject(API_BASE_URL)}/store`;

  private get<T>(path: string, query: Query = {}) {
    let params = new HttpParams();
    for (const [key, value] of Object.entries(query)) {
      if (value !== undefined && value !== null && value !== '') {
        params = params.set(key, String(value));
      }
    }
    return firstValueFrom(this.http.get<T>(`${this.base}${path}`, { params }));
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

  overview() {
    return this.get<Overview>('/overview');
  }

  // ─── Produtos ───────────────────────────────────────────────────────────

  products(query: {
    page: number;
    pageSize: number;
    search?: string;
    status?: string;
  }) {
    return this.get<Page<ProductSummary>>('/products', query);
  }

  product(id: string) {
    return this.get<ProductDetail>(`/products/${id}`);
  }

  createProduct(body: ProductInput) {
    return this.send<ProductDetail>('POST', '/products', body);
  }

  updateProduct(id: string, body: Partial<ProductInput>) {
    return this.send<ProductDetail>('PATCH', `/products/${id}`, body);
  }

  updateProductStatus(id: string, status: ProductStatus) {
    return this.send<ProductDetail>('PATCH', `/products/${id}/status`, {
      status,
    });
  }

  /** Pede a URL pré-assinada, envia o arquivo ao storage e registra a foto. */
  async uploadProductImage(id: string, file: File): Promise<ProductDetail> {
    const upload = await this.send<PresignedUpload>(
      'POST',
      `/products/${id}/images/uploads`,
      {
        contentType: file.type,
      },
    );
    const response = await fetch(upload.uploadUrl, {
      method: 'PUT',
      headers: upload.headers,
      body: file,
    });
    if (!response.ok) throw new Error('Falha no envio da foto');
    return this.send<ProductDetail>('POST', `/products/${id}/images`, {
      storageKey: upload.key,
    });
  }

  updateImageAlt(id: string, imageId: string, altText: string | null) {
    return this.send<ProductDetail>(
      'PATCH',
      `/products/${id}/images/${imageId}`,
      { altText },
    );
  }

  updateImageColor(id: string, imageId: string, colorId: string | null) {
    return this.send<ProductDetail>(
      'PATCH',
      `/products/${id}/images/${imageId}`,
      { colorId },
    );
  }

  /** Cores, acessórios e serviços do configurador (substitui tudo). */
  saveCustomization(id: string, body: CustomizationInput) {
    return this.send<ProductDetail>(
      'PUT',
      `/products/${id}/customization`,
      body,
    );
  }

  reorderImages(id: string, imageIds: string[]) {
    return this.send<ProductDetail>('PATCH', `/products/${id}/images/order`, {
      imageIds,
    });
  }

  removeImage(id: string, imageId: string) {
    return this.send<ProductDetail>(
      'DELETE',
      `/products/${id}/images/${imageId}`,
    );
  }

  // ─── Leads ──────────────────────────────────────────────────────────────

  leads(query: {
    page: number;
    pageSize: number;
    status?: string;
    search?: string;
  }) {
    return this.get<LeadPage>('/leads', query);
  }

  lead(id: string) {
    return this.get<Lead>(`/leads/${id}`);
  }

  updateLeadStatus(id: string, status: LeadStatus) {
    return this.send<Lead>('PATCH', `/leads/${id}/status`, { status });
  }

  /** Exclusão definitiva a pedido do titular (LGPD; só administradores). */
  deleteLead(id: string) {
    return this.send('DELETE', `/leads/${id}`);
  }

  // ─── Loja e equipe (administradores) ────────────────────────────────────

  settings() {
    return this.get<StoreSettings>('/settings');
  }

  updateSettings(body: Partial<StoreSettings>) {
    return this.send<StoreSettings>('PUT', '/settings', body);
  }

  team() {
    return this.get<Team>('/team');
  }

  invite(email: string, role: MembershipRole) {
    return this.send('POST', '/team/invites', { email, role });
  }

  revokeInvite(inviteId: string) {
    return this.send('DELETE', `/team/invites/${inviteId}`);
  }

  updateRole(userId: string, role: MembershipRole) {
    return this.send<Team>('PATCH', `/team/members/${userId}`, { role });
  }

  removeMember(userId: string) {
    return this.send('DELETE', `/team/members/${userId}`);
  }
}
