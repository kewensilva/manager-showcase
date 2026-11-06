import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import {
  NonNullableFormBuilder,
  ReactiveFormsModule,
  Validators,
} from '@angular/forms';
import { MatCheckboxModule } from '@angular/material/checkbox';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import type { CustomerInput } from '../../core/aftersales-api';

/** Grupo de campos do cliente (cadastro avulso ou dentro da venda). */
export function customerGroup(fb: NonNullableFormBuilder) {
  return fb.group({
    name: ['', [Validators.required, Validators.minLength(2)]],
    document: [
      '',
      [
        Validators.required,
        Validators.pattern(/^\s*\d{3}\.?\d{3}\.?\d{3}-?\d{2}\s*$/),
      ],
    ],
    phone: [''],
    email: ['', Validators.email],
    birthDate: [''],
    addressLine: [''],
    city: [''],
    state: ['', Validators.pattern(/^\s*[A-Za-z]{2}\s*$|^$/)],
    postalCode: [''],
    notes: [''],
    consent: [false, Validators.requiredTrue],
  });
}

export type CustomerGroup = ReturnType<typeof customerGroup>;

export function customerInput(
  group: CustomerGroup,
): CustomerInput & { consent: true } {
  const v = group.getRawValue();
  const blank = (value: string) => value.trim() || null;
  return {
    name: v.name.trim(),
    document: v.document.replace(/\D/g, ''),
    phone: blank(v.phone.replace(/\D/g, '')),
    email: blank(v.email),
    birthDate: blank(v.birthDate),
    addressLine: blank(v.addressLine),
    city: blank(v.city),
    state: blank(v.state.toUpperCase()),
    postalCode: blank(v.postalCode.replace(/\D/g, '')),
    notes: blank(v.notes),
    consent: true,
  };
}

/** Campos do cliente. O aceite da LGPD é obrigatório para gravar. */
@Component({
  selector: 'sa-customer-fields',
  imports: [
    ReactiveFormsModule,
    MatCheckboxModule,
    MatFormFieldModule,
    MatInputModule,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styles: `
    .full {
      width: 100%;
    }
  `,
  template: `
    <div [formGroup]="group()">
      <div class="form-grid">
        <mat-form-field>
          <mat-label>Nome completo</mat-label>
          <input matInput formControlName="name" autocomplete="off" />
        </mat-form-field>
        <mat-form-field>
          <mat-label>CPF</mat-label>
          <input matInput formControlName="document" inputmode="numeric" />
          @if (group().controls.document.invalid) {
            <mat-error>CPF com 11 dígitos</mat-error>
          }
        </mat-form-field>
        <mat-form-field>
          <mat-label>Telefone / WhatsApp</mat-label>
          <input matInput formControlName="phone" inputmode="tel" />
        </mat-form-field>
        <mat-form-field>
          <mat-label>E-mail</mat-label>
          <input matInput formControlName="email" type="email" />
          <mat-hint>Usado nos lembretes e no acesso a "Minha moto"</mat-hint>
        </mat-form-field>
        <mat-form-field>
          <mat-label>Nascimento</mat-label>
          <input matInput formControlName="birthDate" type="date" />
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
      <mat-form-field class="full">
        <mat-label>Observações</mat-label>
        <textarea matInput rows="2" formControlName="notes"></textarea>
      </mat-form-field>
      <mat-checkbox formControlName="consent">
        O cliente autorizou o uso dos dados para garantia, revisões e contato
        (LGPD)
      </mat-checkbox>
    </div>
  `,
})
export class CustomerFields {
  readonly group = input.required<CustomerGroup>();
}
