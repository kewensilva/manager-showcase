import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import {
  LeadForm,
  StoreContext,
  WhatsappLink,
  formatPhone,
} from '@manager-showcase/storefront/templates';
import { Seo } from '../seo';

@Component({
  selector: 'sf-contact-page',
  imports: [LeadForm, WhatsappLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styleUrl: './page.scss',
  template: `
    @let s = context.store();
    <div class="page">
      <h1>Contato</h1>
      <div class="product">
        <div class="info">
          <h2>{{ s.name }}</h2>
          @if (s.about) {
            <p class="text">{{ s.about }}</p>
          }
          <dl class="specs">
            @if (s.addressLine || s.city) {
              <dt>Endereço</dt>
              <dd>
                {{ s.addressLine }}{{ s.addressLine && s.city ? ', ' : ''
                }}{{ s.city }}{{ s.state ? ' - ' + s.state : '' }}
              </dd>
            }
            @if (s.whatsappNumber) {
              <dt>WhatsApp</dt>
              <dd>{{ phone(s.whatsappNumber) }}</dd>
            }
            @if (s.phone) {
              <dt>Telefone</dt>
              <dd>{{ s.phone }}</dd>
            }
            @if (s.email) {
              <dt>E-mail</dt>
              <dd>
                <a [href]="'mailto:' + s.email">{{ s.email }}</a>
              </dd>
            }
          </dl>
          <sf-whatsapp-link />
        </div>
        <section class="contact">
          <h2>Envie uma mensagem</h2>
          <sf-lead-form />
        </section>
      </div>
    </div>
  `,
})
export class ContactPage {
  protected readonly context = inject(StoreContext);
  protected readonly phone = formatPhone;

  constructor() {
    inject(Seo).set({
      title: 'Contato',
      description: `Fale com a ${this.context.store().name}: WhatsApp, telefone e formulário de contato.`,
      path: '/contato',
    });
  }
}
