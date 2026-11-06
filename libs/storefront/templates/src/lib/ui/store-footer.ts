import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
} from '@angular/core';
import { RouterLink } from '@angular/router';
import { formatPhone } from '../data/format';
import { StoreContext } from '../data/store-context';

/** Rótulos dos dias em openingHours (chaves do painel). */
export const DAY_LABELS: Record<string, string> = {
  'mon-fri': 'Seg a sex',
  mon: 'Segunda',
  tue: 'Terça',
  wed: 'Quarta',
  thu: 'Quinta',
  fri: 'Sexta',
  sat: 'Sábado',
  sun: 'Domingo',
};

/** Rodapé com contato, endereço e horários; o template define as cores. */
@Component({
  selector: 'sf-store-footer',
  imports: [RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styles: `
    footer {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(min(200px, 100%), 1fr));
      gap: 24px;
      max-width: 1120px;
      margin: 0 auto;
      padding: 40px 16px 88px;
      font-size: 14px;
    }
    h2 {
      margin: 0 0 8px;
      font-size: 15px;
    }
    p,
    ul {
      margin: 0;
      padding: 0;
      list-style: none;
      line-height: 1.7;
    }
    a {
      color: inherit;
    }
    .legal {
      grid-column: 1 / -1;
      opacity: 0.7;
      font-size: 12px;
    }
  `,
  template: `
    @let s = context.store();
    <footer>
      <div>
        <h2>{{ s.name }}</h2>
        @if (s.addressLine) {
          <p>{{ s.addressLine }}</p>
        }
        @if (s.city) {
          <p>{{ s.city }}{{ s.state ? ' - ' + s.state : '' }}</p>
        }
      </div>
      <div>
        <h2>Contato</h2>
        <ul>
          @if (s.whatsappNumber) {
            <li>WhatsApp {{ phone(s.whatsappNumber) }}</li>
          }
          @if (s.phone) {
            <li>Telefone {{ s.phone }}</li>
          }
          @if (s.email) {
            <li>
              <a [href]="'mailto:' + s.email">{{ s.email }}</a>
            </li>
          }
          <li><a routerLink="/contato">Fale conosco</a></li>
          <li>
            <a routerLink="/minha-moto">Minha moto (garantia e revisões)</a>
          </li>
        </ul>
      </div>
      @if (hours().length) {
        <div>
          <h2>Horários</h2>
          <ul>
            @for (h of hours(); track h[0]) {
              <li>{{ h[0] }}: {{ h[1] }}</li>
            }
          </ul>
        </div>
      }
      <p class="legal">
        © {{ year }} {{ s.name }}. Seus dados são tratados conforme a LGPD.
      </p>
    </footer>
  `,
})
export class StoreFooter {
  protected readonly context = inject(StoreContext);
  protected readonly phone = formatPhone;
  protected readonly year = new Date().getFullYear();
  protected readonly hours = computed(() =>
    Object.entries(this.context.store().openingHours).map(
      ([day, value]) => [DAY_LABELS[day] ?? day, value] as const,
    ),
  );
}
