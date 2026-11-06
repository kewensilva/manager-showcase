/**
 * Configurador da vitrine: cor, acessórios e serviços somados ao veículo.
 *
 * `buildConfiguration` é usado pela vitrine (para mostrar o total) e pela API
 * (para gravar o lead). A API sempre recalcula a partir do banco: o total que
 * o navegador mostra nunca é aceito como veio.
 */
import type { AddonKind, ServiceType } from './enums';
import type { ProductImageView } from './storefront';

export interface ProductColorView {
  id: string;
  name: string;
  /** Amostra, ex.: #1F2937. */
  hex: string;
  /** Acréscimo sobre o preço do veículo, decimal em string. */
  priceDelta: string;
  isDefault: boolean;
  /** Fotos desta cor; vazio = a vitrine usa as fotos gerais. */
  images: ProductImageView[];
}

export interface ProductAddonView {
  id: string;
  kind: AddonKind;
  serviceType: ServiceType | null;
  name: string;
  description: string | null;
  price: string;
  /** Duração do serviço, quando houver (ex.: garantia estendida). */
  months: number | null;
}

/** O que o cliente escolheu. Sem `colorId`, vale a cor padrão. */
export interface ConfigurationInput {
  colorId?: string;
  addonIds: string[];
}

export interface ConfigurationItem {
  id: string;
  kind: AddonKind;
  serviceType: ServiceType | null;
  name: string;
  price: string;
  months: number | null;
}

/** Configuração congelada no lead: não muda se o catálogo mudar depois. */
export interface ConfigurationSnapshot {
  product: { slug: string; name: string; basePrice: string | null };
  color: { id: string; name: string; hex: string; priceDelta: string } | null;
  items: ConfigurationItem[];
  /** Cor + adicionais (sempre conhecido). */
  extrasTotal: string;
  /** Veículo + extras; nulo quando o veículo é "sob consulta". */
  total: string | null;
}

/** Escolha inválida para o veículo (cor ou item de outro produto, repetido…). */
export class ConfigurationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'ConfigurationError';
  }
}

/** "12490.5" → 1249050. Aceita só decimais não negativos com até 2 casas. */
export function toCents(value: string): number {
  const match = /^(\d+)(?:\.(\d{1,2}))?$/.exec(value.trim());
  if (!match) throw new ConfigurationError(`Valor inválido: ${value}`);
  return Number(match[1]) * 100 + Number((match[2] ?? '').padEnd(2, '0'));
}

/** 1249050 → "12490.50". */
export function fromCents(cents: number): string {
  return `${Math.floor(cents / 100)}.${String(cents % 100).padStart(2, '0')}`;
}

/** A cor que vale quando o cliente ainda não escolheu. */
export function defaultColor<T extends { isDefault: boolean }>(
  colors: readonly T[],
): T | null {
  return colors.find((c) => c.isDefault) ?? colors[0] ?? null;
}

export function buildConfiguration(
  product: { slug: string; name: string; price: string | null },
  colors: readonly Omit<ProductColorView, 'images'>[],
  addons: readonly ProductAddonView[],
  input: ConfigurationInput,
): ConfigurationSnapshot {
  const color = input.colorId
    ? colors.find((c) => c.id === input.colorId)
    : defaultColor(colors);
  if (input.colorId && !color) {
    throw new ConfigurationError('Cor não disponível para este veículo');
  }
  if (new Set(input.addonIds).size !== input.addonIds.length) {
    throw new ConfigurationError('Item repetido na configuração');
  }
  const chosen = new Set(input.addonIds);
  const items = addons.filter((a) => chosen.has(a.id));
  if (items.length !== chosen.size) {
    throw new ConfigurationError('Item não disponível para este veículo');
  }

  const extras =
    (color ? toCents(color.priceDelta) : 0) +
    items.reduce((sum, item) => sum + toCents(item.price), 0);
  return {
    product: {
      slug: product.slug,
      name: product.name,
      basePrice: product.price,
    },
    color: color
      ? {
          id: color.id,
          name: color.name,
          hex: color.hex,
          priceDelta: fromCents(toCents(color.priceDelta)),
        }
      : null,
    items: items.map((item) => ({
      id: item.id,
      kind: item.kind,
      serviceType: item.serviceType,
      name: item.name,
      price: fromCents(toCents(item.price)),
      months: item.months,
    })),
    extrasTotal: fromCents(extras),
    total:
      product.price === null
        ? null
        : fromCents(toCents(product.price) + extras),
  };
}
