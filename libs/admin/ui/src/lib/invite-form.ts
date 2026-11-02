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
import { MatSelectModule } from '@angular/material/select';
import type { MembershipRole } from '@manager-showcase/shared/contracts';
import { Notify } from './notify';

/** Convite por e-mail para a equipe da loja. */
@Component({
  selector: 'ui-invite-form',
  imports: [
    ReactiveFormsModule,
    MatButtonModule,
    MatFormFieldModule,
    MatInputModule,
    MatSelectModule,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styles: `
    form {
      display: flex;
      flex-wrap: wrap;
      align-items: flex-start;
      gap: 12px;
    }
    .email {
      flex: 2 1 240px;
    }
    .role {
      flex: 1 1 160px;
    }
    button {
      height: 56px;
    }
  `,
  template: `
    <form [formGroup]="form" (ngSubmit)="submit()">
      <mat-form-field class="email">
        <mat-label>E-mail</mat-label>
        <input matInput type="email" formControlName="email" />
      </mat-form-field>
      <mat-form-field class="role">
        <mat-label>Papel</mat-label>
        <mat-select formControlName="role">
          <mat-option value="STORE_ADMIN">Administrador</mat-option>
          <mat-option value="STORE_OPERATOR">Operador</mat-option>
        </mat-select>
      </mat-form-field>
      <button mat-flat-button type="submit" [disabled]="sending()">
        {{ sending() ? 'Enviando…' : 'Enviar convite' }}
      </button>
    </form>
  `,
})
export class InviteForm implements OnInit {
  private readonly notify = inject(Notify);

  /** Envia o convite (rota do Master Admin ou do painel do lojista). */
  readonly send =
    input.required<(email: string, role: MembershipRole) => Promise<unknown>>();
  readonly defaultRole = input<MembershipRole>('STORE_ADMIN');
  readonly invited = output<string>();

  protected readonly sending = signal(false);
  protected readonly form = inject(NonNullableFormBuilder).group({
    email: ['', [Validators.required, Validators.email]],
    role: ['STORE_ADMIN' as MembershipRole, Validators.required],
  });

  ngOnInit(): void {
    this.form.controls.role.setValue(this.defaultRole());
  }

  protected async submit(): Promise<void> {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    this.sending.set(true);
    try {
      const { email, role } = this.form.getRawValue();
      await this.send()(email, role);
      this.notify.success(`Convite enviado para ${email}`);
      this.form.reset({ email: '', role });
      this.invited.emit(email);
    } catch (error) {
      this.notify.error(error);
    } finally {
      this.sending.set(false);
    }
  }
}
