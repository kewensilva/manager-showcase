import { Injectable, inject } from '@angular/core';
import { MatSnackBar } from '@angular/material/snack-bar';
import { errorMessage } from '@manager-showcase/admin/auth';

/** Mensagens rápidas de sucesso/erro. */
@Injectable({ providedIn: 'root' })
export class Notify {
  private readonly snack = inject(MatSnackBar);

  success(message: string): void {
    this.snack.open(message, 'OK', { duration: 3000 });
  }

  error(error: unknown, fallback?: string): void {
    this.snack.open(errorMessage(error, fallback), 'Fechar', {
      duration: 6000,
    });
  }
}
