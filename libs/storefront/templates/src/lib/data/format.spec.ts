import { formatPhone, formatPrice, whatsappUrl } from './format';

describe('formatPrice', () => {
  it('formata em reais sem centavos', () => {
    expect(formatPrice('18990.00').replace(/\s/g, ' ')).toBe('R$ 18.990');
  });

  it('preço nulo é "sob consulta"', () => {
    expect(formatPrice(null)).toBe('Sob consulta');
  });
});

describe('formatPhone', () => {
  it('formata número com DDI', () => {
    expect(formatPhone('5511988887777')).toBe('(11) 98888-7777');
  });

  it('formata fixo de 10 dígitos', () => {
    expect(formatPhone('1133334444')).toBe('(11) 3333-4444');
  });
});

describe('whatsappUrl', () => {
  it('codifica a mensagem', () => {
    expect(whatsappUrl('5511900000001', 'Olá, tudo bem?')).toBe(
      'https://wa.me/5511900000001?text=Ol%C3%A1%2C%20tudo%20bem%3F',
    );
  });
});
