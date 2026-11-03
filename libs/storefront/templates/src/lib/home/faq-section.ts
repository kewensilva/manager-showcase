import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
} from '@angular/core';
import { LIMITS } from '@manager-showcase/shared/vehicle';
import { formatPhone } from '../data/format';
import { StoreContext } from '../data/store-context';
import { DAY_LABELS } from '../ui/store-footer';

/**
 * Perguntas frequentes com respostas a partir dos dados da loja e da
 * Resolução CONTRAN 996/2023. As cores vêm das variáveis do template.
 */
@Component({
  selector: 'sf-faq',
  changeDetection: ChangeDetectionStrategy.OnPush,
  styles: `
    :host {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(min(420px, 100%), 1fr));
      gap: 12px;
    }
    details {
      padding: 0 18px;
      border: 1px solid var(--card-border, #e5e7eb);
      border-radius: var(--card-radius, 12px);
      background: var(--card-bg, #fff);
    }
    summary {
      display: flex;
      justify-content: space-between;
      gap: 12px;
      padding: 16px 0;
      font-weight: 700;
      cursor: pointer;
      list-style: none;
    }
    summary::-webkit-details-marker {
      display: none;
    }
    summary::after {
      content: '+';
      color: var(--store-primary);
      font-size: 20px;
      line-height: 1;
    }
    details[open] summary::after {
      content: '−';
    }
    p {
      margin: 0 0 16px;
      line-height: 1.6;
      opacity: 0.85;
    }
  `,
  template: `
    @for (item of items(); track item.q) {
      <details>
        <summary>{{ item.q }}</summary>
        <p>{{ item.a }}</p>
      </details>
    }
  `,
})
export class FaqSection {
  private readonly context = inject(StoreContext);

  protected readonly items = computed(() => {
    const s = this.context.store();
    const ema = LIMITS.selfPropelled;
    const items = [
      {
        q: 'Preciso de CNH para pilotar?',
        a: `Depende do veículo. Pela Resolução CONTRAN 996/2023, bicicletas elétricas (pedal assistido, sem acelerador, até ${LIMITS.ebike.powerW} W e ${LIMITS.ebike.speedKmh} km/h) e autopropelidos (até ${ema.powerW} W, ${ema.speedKmh} km/h, ${ema.widthCm} cm de largura e ${ema.wheelbaseCm} cm entre eixos) dispensam habilitação e placa. Ciclomotores exigem ACC ou CNH A e emplacamento. Cada veículo aqui mostra o enquadramento na própria página.`,
      },
      {
        q: 'Como escolho entre dois modelos?',
        a: 'Marque "Comparar" em até 4 veículos e veja autonomia, potência, recarga, dimensões e exigências legais lado a lado, com o melhor valor de cada item destacado.',
      },
      {
        q: 'Como funciona a recarga?',
        a: 'A maioria carrega em tomada comum, com o carregador que acompanha o veículo. O tempo de recarga e se a bateria é removível estão na ficha técnica de cada modelo.',
      },
      {
        q: 'Posso fazer um test ride?',
        a: s.whatsappNumber
          ? 'Fale com a gente pelo WhatsApp ou pelo formulário de contato para combinar o melhor horário.'
          : 'Fale com a gente pelo formulário de contato para combinar o melhor horário.',
      },
    ];
    const where = [
      s.addressLine,
      s.city && `${s.city}${s.state ? ' - ' + s.state : ''}`,
    ]
      .filter(Boolean)
      .join(', ');
    const hours = Object.entries(s.openingHours).map(
      ([day, value]) => `${DAY_LABELS[day] ?? day} ${value}`,
    );
    if (where || hours.length || s.phone) {
      items.push({
        q: 'Onde fica a loja?',
        a: [
          where && `Estamos em ${where}.`,
          hours.length && `Horário: ${hours.join(' · ')}.`,
          s.phone && `Telefone: ${formatPhone(s.phone)}.`,
        ]
          .filter(Boolean)
          .join(' '),
      });
    }
    return items;
  });
}
