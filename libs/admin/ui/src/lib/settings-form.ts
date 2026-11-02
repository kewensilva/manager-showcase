import {
  ChangeDetectionStrategy,
  Component,
  OnInit,
  inject,
  input,
  output,
  signal,
} from '@angular/core';
import {
  NonNullableFormBuilder,
  ReactiveFormsModule,
  Validators,
} from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { Notify } from './notify';

/** Informações comerciais editáveis (mesmo formato nos dois painéis). */
export interface StoreSettings {
  whatsappNumber: string | null;
  phone: string | null;
  email: string | null;
  about: string | null;
  addressLine: string | null;
  city: string | null;
  state: string | null;
  postalCode: string | null;
}

/** Informações comerciais: contato, WhatsApp, endereço e "sobre". */
@Component({
  selector: 'ui-settings-form',
  imports: [
    ReactiveFormsModule,
    MatButtonModule,
    MatFormFieldModule,
    MatInputModule,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <form [formGroup]="form" (ngSubmit)="submit()">
      <div class="form-grid">
        <mat-form-field>
          <mat-label>WhatsApp</mat-label>
          <input
            matInput
            formControlName="whatsappNumber"
            placeholder="55 11 99999-0000"
            inputmode="tel"
          />
          <mat-hint>Com DDI e DDD</mat-hint>
        </mat-form-field>
        <mat-form-field>
          <mat-label>Telefone</mat-label>
          <input matInput formControlName="phone" inputmode="tel" />
        </mat-form-field>
        <mat-form-field>
          <mat-label>E-mail de contato</mat-label>
          <input matInput type="email" formControlName="email" />
        </mat-form-field>
        <mat-form-field>
          <mat-label>Endereço</mat-label>
          <input matInput formControlName="addressLine" />
        </mat-form-field>
        <mat-form-field>
          <mat-label>Cidade</mat-label>
          <input matInput formControlName="city" />
        </mat-form-field>
        <mat-form-field>
          <mat-label>UF</mat-label>
          <input matInput formControlName="state" maxlength="2" />
        </mat-form-field>
        <mat-form-field>
          <mat-label>CEP</mat-label>
          <input matInput formControlName="postalCode" inputmode="numeric" />
        </mat-form-field>
      </div>
      <mat-form-field style="width: 100%">
        <mat-label>Sobre a loja</mat-label>
        <textarea matInput rows="4" formControlName="about"></textarea>
      </mat-form-field>
      <div class="actions">
        <button mat-flat-button type="submit" [disabled]="saving()">
          {{ saving() ? 'Salvando…' : submitLabel() }}
        </button>
      </div>
    </form>
  `,
})
export class SettingsForm implements OnInit {
  private readonly notify = inject(Notify);

  /** Grava os dados (rota do Master Admin ou do painel do lojista). */
  readonly save =
    input.required<(body: Partial<StoreSettings>) => Promise<unknown>>();
  readonly settings = input<StoreSettings | null>(null);
  readonly submitLabel = input('Salvar');
  readonly saved = output<void>();

  protected readonly saving = signal(false);
  protected readonly form = inject(NonNullableFormBuilder).group({
    whatsappNumber: [''],
    phone: [''],
    email: ['', Validators.email],
    addressLine: [''],
    city: [''],
    state: ['', Validators.pattern(/^[A-Za-z]{2}$/)],
    postalCode: [''],
    about: [''],
  });

  ngOnInit(): void {
    const settings = this.settings();
    if (!settings) return;
    this.form.patchValue(
      Object.fromEntries(
        Object.entries(settings).map(([key, value]) => [key, value ?? '']),
      ),
    );
  }

  protected async submit(): Promise<void> {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    this.saving.set(true);
    try {
      const value = this.form.getRawValue();
      // Campos vazios viram null para limpar o valor salvo.
      const body = Object.fromEntries(
        Object.entries(value).map(([key, v]) => [
          key,
          v.trim() === '' ? null : v.trim(),
        ]),
      ) as Partial<StoreSettings>;
      if (body.state) body.state = body.state.toUpperCase();
      await this.save()(body);
      this.notify.success('Informações comerciais salvas');
      this.saved.emit();
    } catch (error) {
      this.notify.error(error);
    } finally {
      this.saving.set(false);
    }
  }
}
