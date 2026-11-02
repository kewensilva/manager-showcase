import { auditLabel, statusLabel } from './labels';
import { PaginatorIntlPt } from './paginator-intl';

describe('statusLabel', () => {
  it('traduz status conhecidos com o tom certo', () => {
    expect(statusLabel('tenant', 'SUSPENDED')).toEqual({
      label: 'Suspensa',
      tone: 'danger',
    });
    expect(statusLabel('storefront', 'PUBLISHED')).toEqual({
      label: 'Publicada',
      tone: 'ok',
    });
  });

  it('mantém o valor bruto para status desconhecido e traço para vazio', () => {
    expect(statusLabel('tenant', 'NOVO')).toEqual({
      label: 'NOVO',
      tone: 'neutral',
    });
    expect(statusLabel('tenant', null).label).toBe('—');
  });
});

describe('auditLabel', () => {
  it('descreve ações conhecidas e repete as desconhecidas', () => {
    expect(auditLabel('tenant.create')).toBe('Loja criada');
    expect(auditLabel('algo.novo')).toBe('algo.novo');
  });
});

describe('PaginatorIntlPt', () => {
  const intl = new PaginatorIntlPt();

  it('monta o intervalo em português', () => {
    expect(intl.getRangeLabel(0, 20, 45)).toBe('1 – 20 de 45');
    expect(intl.getRangeLabel(2, 20, 45)).toBe('41 – 45 de 45');
    expect(intl.getRangeLabel(0, 20, 0)).toBe('0 de 0');
  });
});
