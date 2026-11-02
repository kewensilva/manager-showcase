import { DOCUMENT, RESPONSE_INIT } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { Title } from '@angular/platform-browser';
import type { StorefrontView } from '@manager-showcase/shared/contracts';
import { StoreContext } from '@manager-showcase/storefront/templates';
import { Seo } from './seo';

const VIEW: StorefrontView = {
  tenantId: 't1',
  template: { key: 'classic', version: 1 },
  store: {
    name: 'Volt Motos',
    whatsappNumber: null,
    phone: null,
    email: null,
    about: null,
    addressLine: null,
    city: null,
    state: null,
    postalCode: null,
    openingHours: {},
    socialLinks: {},
  },
  theme: {
    displayName: 'Volt Motos',
    primaryColor: '#1F6FEB',
    secondaryColor: '#0B1F3A',
    logoUrl: null,
    bannerUrl: 'https://cdn.test/banner.jpg',
    faviconUrl: null,
    settings: {},
  },
  seo: {
    title: 'Volt Motos — elétricos',
    description: 'Descrição padrão',
    canonicalOrigin: 'https://www.voltmotos.com.br',
  },
};

describe('Seo', () => {
  const response: ResponseInit = {};
  let seo: Seo;
  let document: Document;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [{ provide: RESPONSE_INIT, useValue: response }],
    });
    TestBed.inject(StoreContext).set(VIEW);
    seo = TestBed.inject(Seo);
    document = TestBed.inject(DOCUMENT);
  });

  const meta = (selector: string) =>
    document.head.querySelector(`meta[${selector}]`)?.getAttribute('content');

  it('usa título e descrição da loja na home', () => {
    seo.set({ path: '/' });
    expect(TestBed.inject(Title).getTitle()).toBe('Volt Motos — elétricos');
    expect(meta('name="description"')).toBe('Descrição padrão');
    expect(meta('property="og:image"')).toBe('https://cdn.test/banner.jpg');
  });

  it('monta canônica no domínio principal e acrescenta o nome da loja', () => {
    seo.set({ title: 'Volt City', path: '/veiculos/volt-city' });
    expect(TestBed.inject(Title).getTitle()).toBe('Volt City | Volt Motos');
    expect(
      document.head
        .querySelector('link[rel="canonical"]')
        ?.getAttribute('href'),
    ).toBe('https://www.voltmotos.com.br/veiculos/volt-city');
    expect(meta('property="og:url"')).toBe(
      'https://www.voltmotos.com.br/veiculos/volt-city',
    );
  });

  it('escapa "<" no JSON-LD e mantém um único script', () => {
    seo.set({ path: '/', jsonLd: { name: '</script><b>x' } });
    seo.set({ path: '/', jsonLd: { name: 'segundo' } });
    const scripts = document.head.querySelectorAll('script#ld-json');
    expect(scripts).toHaveLength(1);
    seo.set({ path: '/', jsonLd: { name: '</script>' } });
    const text = document.getElementById('ld-json')?.textContent ?? '';
    expect(text).not.toContain('</script>');
    expect(JSON.parse(text)).toEqual({ name: '</script>' });
  });

  it('marca 404 e noindex', () => {
    seo.notFound();
    seo.set({ path: '/x', noindex: true });
    expect(response.status).toBe(404);
    expect(meta('name="robots"')).toBe('noindex');
  });
});
