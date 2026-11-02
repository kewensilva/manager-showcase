import { HttpClient } from '@angular/common/http';
import { Injectable, computed, inject, signal } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { API_BASE_URL, InvitePreview, SessionView } from './session';

/**
 * Sessão do painel. O access token fica só em memória; o refresh token fica
 * no cookie httpOnly gerenciado pelo navegador. Ao recarregar a página a
 * sessão é restaurada com `refresh()`.
 */
@Injectable({ providedIn: 'root' })
export class AuthStore {
  private readonly http = inject(HttpClient);
  private readonly api = inject(API_BASE_URL);

  private readonly state = signal<SessionView | null>(null);
  private refreshing: Promise<SessionView | null> | null = null;

  readonly session = this.state.asReadonly();
  readonly user = computed(() => this.state()?.user ?? null);
  readonly isAuthenticated = computed(() => this.state() !== null);
  readonly isSuperAdmin = computed(
    () => this.state()?.user.platformRole === 'SUPER_ADMIN',
  );
  readonly memberships = computed(() => this.state()?.memberships ?? []);
  readonly activeTenant = computed(() => {
    const session = this.state();
    return (
      session?.memberships.find((m) => m.tenantId === session.activeTenantId) ??
      null
    );
  });

  get accessToken(): string | null {
    return this.state()?.accessToken ?? null;
  }

  async login(
    email: string,
    password: string,
    tenantId?: string,
  ): Promise<SessionView> {
    const session = await firstValueFrom(
      this.http.post<SessionView>(
        `${this.api}/auth/login`,
        { email, password, ...(tenantId ? { tenantId } : {}) },
        { withCredentials: true },
      ),
    );
    this.state.set(session);
    return session;
  }

  /**
   * Renova a sessão pelo cookie. Chamadas simultâneas compartilham a mesma
   * requisição (o servidor rejeitaria a segunda por reuso de token).
   */
  refresh(): Promise<SessionView | null> {
    this.refreshing ??= firstValueFrom(
      this.http.post<SessionView>(
        `${this.api}/auth/refresh`,
        {},
        { withCredentials: true },
      ),
    )
      .then((session) => {
        this.state.set(session);
        return session;
      })
      .catch(() => {
        this.state.set(null);
        return null;
      })
      .finally(() => {
        this.refreshing = null;
      });
    return this.refreshing;
  }

  async logout(): Promise<void> {
    try {
      await firstValueFrom(
        this.http.post(
          `${this.api}/auth/logout`,
          {},
          { withCredentials: true },
        ),
      );
    } finally {
      this.state.set(null);
    }
  }

  /** Limpa a sessão local sem chamar a API (ex.: refresh já falhou). */
  clear(): void {
    this.state.set(null);
  }

  async switchTenant(tenantId: string): Promise<SessionView> {
    const session = await firstValueFrom(
      this.http.post<SessionView>(
        `${this.api}/auth/switch-tenant`,
        { tenantId },
        { withCredentials: true },
      ),
    );
    this.state.set(session);
    return session;
  }

  previewInvite(token: string): Promise<InvitePreview> {
    return firstValueFrom(
      this.http.post<InvitePreview>(`${this.api}/auth/invites/preview`, {
        token,
      }),
    );
  }

  acceptInvite(
    token: string,
    name: string,
    password: string,
  ): Promise<{ email: string }> {
    return firstValueFrom(
      this.http.post<{ email: string }>(`${this.api}/auth/invites/accept`, {
        token,
        name,
        password,
      }),
    );
  }
}
