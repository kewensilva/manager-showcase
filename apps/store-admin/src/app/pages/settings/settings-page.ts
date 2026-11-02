import {
  ChangeDetectionStrategy,
  Component,
  inject,
  resource,
} from '@angular/core';
import { errorMessage } from '@manager-showcase/admin/auth';
import { SettingsForm, StoreSettings } from '@manager-showcase/admin/ui';
import { StoreApi } from '../../core/store-api';

/** Informações comerciais exibidas na vitrine (só administradores). */
@Component({
  selector: 'sa-settings-page',
  imports: [SettingsForm],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section class="page">
      <header class="page-header"><h1>Dados da loja</h1></header>
      <p class="muted">
        Contato, endereço e descrição aparecem na vitrine. Template, cores e
        domínio são configurados pela equipe da plataforma.
      </p>
      @if (settings.error()) {
        <p class="panel">{{ message(settings.error()) }}</p>
      } @else if (settings.value(); as current) {
        <div class="panel">
          <ui-settings-form [settings]="current" [save]="save" />
        </div>
      } @else {
        <p class="muted">Carregando…</p>
      }
    </section>
  `,
})
export class SettingsPage {
  private readonly api = inject(StoreApi);
  protected readonly settings = resource({ loader: () => this.api.settings() });
  protected readonly save = (body: Partial<StoreSettings>) =>
    this.api.updateSettings(body);
  protected readonly message = (error: unknown) => errorMessage(error);
}
