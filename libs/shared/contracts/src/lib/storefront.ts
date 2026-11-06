/**
 * Contrato da API pública da vitrine (/api/public/*), usado pela API e pelo
 * app storefront. Só contém dados públicos da loja.
 */
import type {
  ConfigurationInput,
  ProductAddonView,
  ProductColorView,
} from './configuration';
import type {
  ProductCategory,
  ProductCondition,
  RegulatoryClass,
} from './enums';

/** Cabeçalho com o hostname da vitrine, enviado pelo servidor SSR à API. */
export const STOREFRONT_HOST_HEADER = 'x-storefront-host';

export interface StorefrontView {
  tenantId: string;
  template: { key: string; version: number };
  store: {
    name: string;
    whatsappNumber: string | null;
    phone: string | null;
    email: string | null;
    about: string | null;
    addressLine: string | null;
    city: string | null;
    state: string | null;
    postalCode: string | null;
    openingHours: Record<string, string>;
    socialLinks: Record<string, string>;
  };
  theme: {
    displayName: string;
    primaryColor: string;
    secondaryColor: string;
    logoUrl: string | null;
    bannerUrl: string | null;
    faviconUrl: string | null;
    settings: Record<string, unknown>;
  };
  seo: {
    title: string;
    description: string;
    /** Origem canônica (domínio principal), ex.: https://www.loja.com.br */
    canonicalOrigin: string;
  };
}

export interface ProductImageView {
  url: string;
  altText: string | null;
}

export interface ProductSpecView {
  batteryKwh: string | null;
  rangeKm: number | null;
  topSpeedKmh: number | null;
  motorPowerW: number | null;
  chargingTimeHours: string | null;
  weightKg: string | null;
  /** Demais campos da ficha técnica (chaves do catálogo de shared/vehicle). */
  details: Record<string, number | boolean | string>;
  extra: { label: string; value: string }[];
}

export interface ProductCardView {
  slug: string;
  name: string;
  brand: string | null;
  model: string | null;
  year: number | null;
  category: ProductCategory;
  condition: ProductCondition;
  /** Decimal em string; nulo = preço sob consulta. */
  price: string | null;
  featured: boolean;
  cover: ProductImageView | null;
  rangeKm: number | null;
  topSpeedKmh: number | null;
  /** Enquadramento na Resolução CONTRAN 996/2023; nulo = ficha incompleta. */
  regulatoryClass: RegulatoryClass | null;
}

export interface ProductDetailView extends Omit<ProductCardView, 'cover'> {
  description: string | null;
  /** Fotos gerais (sem cor). As de cada cor vêm em `colors`. */
  images: ProductImageView[];
  specification: ProductSpecView | null;
  /** Configurador: vazio = o veículo não tem cores para escolher. */
  colors: ProductColorView[];
  /** Acessórios e serviços ativos. */
  addons: ProductAddonView[];
  updatedAt: string;
}

export interface ProductPage {
  items: ProductCardView[];
  total: number;
  page: number;
  pageSize: number;
}

/** Máximo de veículos lado a lado no comparador. */
export const COMPARE_MAX = 4;

/** Filtro de habilitação: "none" = bicicleta elétrica e autopropelido. */
export type LicenseFilter = 'none' | 'required';

export type ProductSort = 'recent' | 'price_asc' | 'price_desc' | 'range_desc';

export interface ProductQuery {
  search?: string;
  category?: ProductCategory;
  minPrice?: number;
  maxPrice?: number;
  minRangeKm?: number;
  license?: LicenseFilter;
  sort?: ProductSort;
  page?: number;
  pageSize?: number;
}

export interface LeadInput {
  name: string;
  email?: string;
  phone?: string;
  message?: string;
  productSlug?: string;
  /** Escolha feita no configurador (exige `productSlug`). */
  configuration?: ConfigurationInput;
  /** Aceite da política de privacidade (LGPD). */
  consent: true;
  /** Campo-armadilha para robôs; deve vir vazio. */
  website?: string;
}

export interface SitemapEntry {
  path: string;
  updatedAt: string;
}
