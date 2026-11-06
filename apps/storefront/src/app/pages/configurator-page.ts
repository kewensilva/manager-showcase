import { isPlatformBrowser } from '@angular/common';
import { HttpErrorResponse, httpResource } from '@angular/common/http';
import {
  ChangeDetectionStrategy,
  Component,
  PLATFORM_ID,
  computed,
  effect,
  inject,
  input,
  linkedSignal,
  signal,
} from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import {
  NonNullableFormBuilder,
  ReactiveFormsModule,
  Validators,
} from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import {
  type ConfigurationSnapshot,
  type ProductAddonView,
  type ProductDetailView,
  type ProductImageView,
  buildConfiguration,
  defaultColor,
} from '@manager-showcase/shared/contracts';
import {
  StoreContext,
  StoreImage,
  StorefrontApi,
  formatMoney,
  productUrl,
  whatsappUrl,
} from '@manager-showcase/storefront/templates';
import { Seo } from '../seo';

/** Texto do orçamento que vai para o WhatsApp da loja. */
function quoteMessage(config: ConfigurationSnapshot, name: string): string {
  const lines = [
    `Olá! Montei o ${config.product.name} no site e quero um orçamento:`,
    '',
    `Veículo: ${formatMoney(config.product.basePrice)}`,
  ];
  if (config.color) {
    const delta = Number(config.color.priceDelta);
    lines.push(
      `Cor: ${config.color.name}${delta ? ` (+ ${formatMoney(config.color.priceDelta)})` : ''}`,
    );
  }
  for (const item of config.items) {
    lines.push(`${item.name}: ${formatMoney(item.price)}`);
  }
  lines.push('', `Total: ${formatMoney(config.total)}`, '', `Nome: ${name}`);
  return lines.join('\n');
}

/**
 * Configurador do veículo: cor (com as fotos dela), acessórios e serviços,
 * com o total sempre à vista. A escolha fica na URL (?cor=…&itens=…) para ser
 * compartilhada; a API recalcula os preços ao gravar o orçamento.
 */
@Component({
  selector: 'sf-configurator-page',
  imports: [RouterLink, ReactiveFormsModule, StoreImage],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styleUrls: ['./page.scss', './configurator-page.scss'],
  template: `
    <div class="page">
      <a class="back" [routerLink]="['/veiculos', slug()]"
        >← Voltar ao veículo</a
      >

      @if (notFound()) {
        <h1>Veículo não encontrado</h1>
        <p class="notice">
          <a routerLink="/veiculos">Ver outros veículos</a>
        </p>
      } @else if (product.error()) {
        <p class="notice">Não foi possível carregar este veículo.</p>
      } @else if (product.value(); as p) {
        <h1>Personalize o {{ p.name }}</h1>

        <div class="configurator">
          <div class="preview">
            <sf-image
              [src]="photo()?.url"
              [alt]="photo()?.altText ?? p.name"
              ratio="4 / 3"
              [eager]="true"
            />
            @if (gallery().length > 1) {
              <div class="thumbs">
                @for (image of gallery(); track image.url; let i = $index) {
                  <button
                    type="button"
                    [class.active]="photo()?.url === image.url"
                    [attr.aria-label]="'Ver foto ' + (i + 1)"
                    (click)="photo.set(image)"
                  >
                    <sf-image [src]="image.url" [alt]="''" ratio="4 / 3" />
                  </button>
                }
              </div>
            }
          </div>

          <div class="steps">
            @if (p.colors.length) {
              <section>
                <h2><span>1</span> Cor</h2>
                <div class="swatches" role="radiogroup" aria-label="Cor">
                  @for (color of p.colors; track color.id) {
                    <button
                      type="button"
                      role="radio"
                      class="swatch"
                      [attr.aria-checked]="color.id === colorId()"
                      (click)="colorId.set(color.id)"
                    >
                      <i [style.background]="color.hex" aria-hidden="true"></i>
                      <strong>{{ color.name }}</strong>
                      <small>{{
                        +color.priceDelta
                          ? '+ ' + money(color.priceDelta)
                          : 'Sem acréscimo'
                      }}</small>
                    </button>
                  }
                </div>
              </section>
            }

            @for (group of groups(); track group.title) {
              <section>
                <h2>
                  <span>{{ group.step }}</span> {{ group.title }}
                </h2>
                <ul class="addons">
                  @for (addon of group.items; track addon.id) {
                    <li>
                      <label>
                        <input
                          type="checkbox"
                          [checked]="addonIds().has(addon.id)"
                          (change)="toggle(addon.id)"
                        />
                        <span class="addon-text">
                          <strong>{{ addon.name }}</strong>
                          @if (addon.description) {
                            <small>{{ addon.description }}</small>
                          }
                        </span>
                        <span class="addon-price">{{
                          money(addon.price)
                        }}</span>
                      </label>
                    </li>
                  }
                </ul>
              </section>
            }

            <section class="summary" id="resumo">
              <h2>
                <span>{{ summaryStep() }}</span> Resumo
              </h2>
              @if (config(); as c) {
                <dl>
                  <dt>{{ p.name }}</dt>
                  <dd>{{ money(c.product.basePrice) }}</dd>
                  @if (c.color) {
                    <dt>Cor {{ c.color.name }}</dt>
                    <dd>
                      {{
                        +c.color.priceDelta
                          ? money(c.color.priceDelta)
                          : 'Incluída'
                      }}
                    </dd>
                  }
                  @for (item of c.items; track item.id) {
                    <dt>{{ item.name }}</dt>
                    <dd>{{ money(item.price) }}</dd>
                  }
                  <dt class="total">Total</dt>
                  <dd class="total">{{ money(c.total) }}</dd>
                </dl>
                @if (c.total === null) {
                  <p class="notice">
                    O preço do veículo é sob consulta: a loja confirma o valor
                    final com você. Os itens escolhidos somam
                    {{ money(c.extrasTotal) }}.
                  </p>
                }
              }

              @if (sent()) {
                <p class="success" role="status">
                  Orçamento enviado! A loja vai entrar em contato em breve.
                </p>
              } @else {
                <form [formGroup]="form" novalidate (ngSubmit)="submit()">
                  <label>
                    Nome
                    <input formControlName="name" autocomplete="name" />
                  </label>
                  <div class="row">
                    <label>
                      Telefone / WhatsApp
                      <input
                        formControlName="phone"
                        type="tel"
                        inputmode="tel"
                        autocomplete="tel"
                      />
                    </label>
                    <label>
                      E-mail
                      <input
                        formControlName="email"
                        type="email"
                        autocomplete="email"
                      />
                    </label>
                  </div>
                  <div class="trap" aria-hidden="true">
                    <label
                      >Site
                      <input
                        formControlName="website"
                        tabindex="-1"
                        autocomplete="off"
                    /></label>
                  </div>
                  <label class="consent">
                    <input type="checkbox" formControlName="consent" />
                    <span
                      >Autorizo a loja a usar meus dados para responder este
                      orçamento, conforme a LGPD.</span
                    >
                  </label>
                  @if (error()) {
                    <p class="error" role="alert">{{ error() }}</p>
                  }
                  <div class="actions">
                    @if (hasWhatsapp()) {
                      <button
                        type="button"
                        class="wa"
                        [disabled]="sending()"
                        (click)="sendWhatsapp()"
                      >
                        Enviar orçamento pelo WhatsApp
                      </button>
                    }
                    <button
                      type="submit"
                      class="primary"
                      [disabled]="sending()"
                    >
                      {{
                        sending() ? 'Enviando…' : 'Enviar orçamento para a loja'
                      }}
                    </button>
                  </div>
                </form>
              }
            </section>
          </div>
        </div>

        @if (config(); as c) {
          <div class="total-bar" aria-live="polite">
            <div>
              <small>Total do seu {{ p.name }}</small>
              <strong>{{ money(c.total) }}</strong>
            </div>
            <a href="#resumo">Ver resumo</a>
          </div>
        }
      } @else {
        <p class="count">Carregando…</p>
      }
    </div>
  `,
})
export class ConfiguratorPage {
  private readonly seo = inject(Seo);
  private readonly api = inject(StorefrontApi);
  private readonly context = inject(StoreContext);
  private readonly router = inject(Router);
  private readonly browser = isPlatformBrowser(inject(PLATFORM_ID));
  private readonly query = toSignal(inject(ActivatedRoute).queryParamMap);

  /** Parâmetro de rota :slug. */
  readonly slug = input.required<string>();

  protected readonly money = formatMoney;
  protected readonly product = httpResource<ProductDetailView>(() =>
    productUrl(this.slug()),
  );

  /** Cor escolhida: a da URL, se for deste veículo; senão, a padrão. */
  protected readonly colorId = linkedSignal(() => {
    const colors = this.product.value()?.colors ?? [];
    const wanted = this.query()?.get('cor');
    return (
      colors.find((c) => c.id === wanted)?.id ??
      defaultColor(colors)?.id ??
      null
    );
  });
  protected readonly addonIds = linkedSignal(() => {
    const valid = new Set(this.product.value()?.addons.map((a) => a.id));
    const wanted = this.query()?.get('itens')?.split(',') ?? [];
    return new Set(wanted.filter((id) => valid.has(id)));
  });

  protected readonly color = computed(
    () =>
      this.product.value()?.colors.find((c) => c.id === this.colorId()) ?? null,
  );
  /** Fotos da cor escolhida; sem fotos próprias, as gerais. */
  protected readonly gallery = computed(() => {
    const own = this.color()?.images ?? [];
    return own.length ? own : (this.product.value()?.images ?? []);
  });
  protected readonly photo = linkedSignal<ProductImageView | null>(
    () => this.gallery().at(0) ?? null,
  );

  protected readonly groups = computed(() => {
    const addons = this.product.value()?.addons ?? [];
    let step = this.product.value()?.colors.length ? 1 : 0;
    const group = (title: string, items: ProductAddonView[]) =>
      items.length ? [{ title, items, step: ++step }] : [];
    return [
      ...group(
        'Acessórios',
        addons.filter((a) => a.kind === 'ACCESSORY'),
      ),
      ...group(
        'Serviços',
        addons.filter((a) => a.kind === 'SERVICE'),
      ),
    ];
  });
  protected readonly summaryStep = computed(
    () =>
      (this.product.value()?.colors.length ? 1 : 0) + this.groups().length + 1,
  );

  protected readonly config = computed(() => {
    const p = this.product.value();
    if (!p) return null;
    return buildConfiguration(p, p.colors, p.addons, {
      colorId: this.colorId() ?? undefined,
      addonIds: [...this.addonIds()],
    });
  });

  protected readonly hasWhatsapp = computed(
    () => !!this.context.store().whatsappNumber,
  );

  protected readonly sending = signal(false);
  protected readonly sent = signal(false);
  protected readonly error = signal<string | null>(null);
  protected readonly form = inject(NonNullableFormBuilder).group({
    name: ['', [Validators.required, Validators.minLength(2)]],
    phone: [''],
    email: ['', Validators.email],
    consent: [false, Validators.requiredTrue],
    website: [''],
  });

  protected readonly notFound = computed(() => {
    const error = this.product.error();
    return error instanceof HttpErrorResponse && error.status === 404;
  });

  constructor() {
    // Mantém a escolha na URL, para o link poder ser enviado a alguém.
    effect(() => {
      if (!this.browser || !this.product.value()) return;
      const items = [...this.addonIds()];
      void this.router.navigate([], {
        queryParams: {
          cor: this.colorId() ?? null,
          itens: items.length ? items.join(',') : null,
        },
        replaceUrl: true,
      });
    });
    effect(() => {
      const p = this.product.value();
      this.seo.set({
        title: p ? `Personalizar ${p.name}` : 'Personalizar veículo',
        path: `/veiculos/${this.slug()}/personalizar`,
        image: p?.images[0]?.url,
        noindex: true,
      });
    });
  }

  protected toggle(id: string): void {
    const next = new Set(this.addonIds());
    if (!next.delete(id)) next.add(id);
    this.addonIds.set(next);
  }

  /**
   * Abre o WhatsApp na mesma ação do clique (navegadores de celular bloqueiam
   * abas abertas depois de uma espera) e grava o orçamento em seguida.
   */
  protected sendWhatsapp(): void {
    const config = this.config();
    const number = this.context.store().whatsappNumber;
    if (!this.validate() || !config || !number) return;
    window.open(
      whatsappUrl(number, quoteMessage(config, this.form.getRawValue().name)),
      '_blank',
      'noopener',
    );
    this.api.trackWhatsappClick(this.slug());
    void this.submit();
  }

  private validate(): boolean {
    this.error.set(null);
    const v = this.form.controls;
    const { phone, email } = this.form.getRawValue();
    const message = v.name.invalid
      ? 'Informe seu nome.'
      : !phone.trim() && !email.trim()
        ? 'Informe um telefone ou e-mail para retorno.'
        : v.email.invalid
          ? 'E-mail inválido.'
          : v.consent.invalid
            ? 'É preciso autorizar o uso dos dados para enviar.'
            : null;
    this.error.set(message);
    return message === null;
  }

  protected async submit(): Promise<boolean> {
    if (!this.validate()) return false;
    this.sending.set(true);
    try {
      const { name, phone, email, website } = this.form.getRawValue();
      await this.api.createLead({
        name: name.trim(),
        phone: phone.trim() || undefined,
        email: email.trim() || undefined,
        productSlug: this.slug(),
        configuration: {
          colorId: this.colorId() ?? undefined,
          addonIds: [...this.addonIds()],
        },
        consent: true,
        website: website || undefined,
      });
      this.sent.set(true);
      return true;
    } catch (error) {
      this.error.set(
        error instanceof HttpErrorResponse && error.status === 429
          ? 'Muitas tentativas. Aguarde um minuto e tente de novo.'
          : 'Não foi possível enviar agora. Tente novamente.',
      );
      return false;
    } finally {
      this.sending.set(false);
    }
  }
}
