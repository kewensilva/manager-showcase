import type { ProductCategory } from '@manager-showcase/shared/contracts';

const BRL = new Intl.NumberFormat('pt-BR', {
  style: 'currency',
  currency: 'BRL',
  maximumFractionDigits: 0,
});

/** "18990.00" → "R$ 18.990"; nulo → "Sob consulta". */
export function formatPrice(price: string | null): string {
  if (price === null) return 'Sob consulta';
  const value = Number(price);
  return Number.isFinite(value) ? BRL.format(value) : 'Sob consulta';
}

const BRL_CENTS = new Intl.NumberFormat('pt-BR', {
  style: 'currency',
  currency: 'BRL',
  minimumFractionDigits: 2,
});

/** Valores do configurador, com centavos: "289.9" → "R$ 289,90". */
export function formatMoney(value: string | null): string {
  if (value === null) return 'Sob consulta';
  const number = Number(value);
  return Number.isFinite(number) ? BRL_CENTS.format(number) : 'Sob consulta';
}

export const CATEGORY_LABELS: Record<ProductCategory, string> = {
  MOTORCYCLE: 'Motos',
  SCOOTER: 'Scooters',
  BICYCLE: 'Bicicletas',
  OTHER: 'Outros',
};

/** Link do WhatsApp com mensagem pronta. */
export function whatsappUrl(number: string, message: string): string {
  return `https://wa.me/${number}?text=${encodeURIComponent(message)}`;
}

/** 5511999990000 → (11) 99999-0000 */
export function formatPhone(digits: string | null): string | null {
  if (!digits) return null;
  const local = digits.length > 11 ? digits.slice(digits.length - 11) : digits;
  const match = /^(\d{2})(\d{4,5})(\d{4})$/.exec(local);
  return match ? `(${match[1]}) ${match[2]}-${match[3]}` : digits;
}
