import { Directive, input, signal } from '@angular/core';

/**
 * Mostrar/ocultar senha num botão do sufixo do mat-form-field:
 *
 *   <input matInput #pwd type="password" … />
 *   <button mat-icon-button matSuffix [authPasswordToggle]="pwd" #eye="authPasswordToggle">
 *     <mat-icon>{{ eye.visible() ? 'visibility_off' : 'visibility' }}</mat-icon>
 *   </button>
 */
@Directive({
  selector: 'button[authPasswordToggle]',
  exportAs: 'authPasswordToggle',
  host: {
    type: 'button',
    '[attr.aria-label]': "visible() ? 'Ocultar senha' : 'Mostrar senha'",
    '[attr.title]': "visible() ? 'Ocultar senha' : 'Mostrar senha'",
    '[attr.aria-pressed]': 'visible()',
    '(click)': 'toggle()',
    // Não tira o foco do campo.
    '(mousedown)': '$event.preventDefault()',
  },
})
export class PasswordToggle {
  readonly authPasswordToggle = input.required<HTMLInputElement>();
  readonly visible = signal(false);

  protected toggle(): void {
    const show = !this.visible();
    this.visible.set(show);
    this.authPasswordToggle().type = show ? 'text' : 'password';
  }
}
