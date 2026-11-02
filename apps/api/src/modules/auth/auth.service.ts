import {
  ForbiddenException,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import type { AccessTokenPayload } from '../../common/auth/auth-user';
import type { Env } from '../../config/env.schema';
import { PrismaService } from '../../database/prisma.service';
import {
  MembershipRole,
  PlatformRole,
  TenantStatus,
  UserStatus,
} from '../../generated/prisma/enums';
import { verifyPassword } from './secrets';
import { ClientMeta, SessionsService } from './sessions.service';

export interface MembershipView {
  tenantId: string;
  tenantName: string;
  tenantSlug: string;
  role: MembershipRole;
}

export interface SessionView {
  accessToken: string;
  /** Validade do access token, em segundos. */
  expiresIn: number;
  user: {
    id: string;
    email: string;
    name: string;
    platformRole: PlatformRole | null;
  };
  memberships: MembershipView[];
  activeTenantId: string | null;
}

/** Sessão + refresh token, que o controller grava em cookie httpOnly. */
export interface IssuedSession {
  session: SessionView;
  refreshToken: string;
  refreshExpiresAt: Date;
}

const INVALID_CREDENTIALS = 'E-mail ou senha inválidos';

@Injectable()
export class AuthService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly jwt: JwtService,
    private readonly sessions: SessionsService,
    private readonly config: ConfigService<Env, true>,
  ) {}

  async login(
    email: string,
    password: string,
    requestedTenantId: string | undefined,
    meta: ClientMeta,
  ): Promise<IssuedSession> {
    const user = await this.prisma.user.findUnique({
      where: { email: email.trim().toLowerCase() },
      select: { id: true, passwordHash: true, status: true },
    });
    const valid = await verifyPassword(user?.passwordHash, password);
    if (!user || !valid) throw new UnauthorizedException(INVALID_CREDENTIALS);
    if (user.status !== UserStatus.ACTIVE) {
      throw new ForbiddenException('Usuário bloqueado');
    }

    const memberships = await this.loadMemberships(user.id);
    let activeTenantId: string | null = memberships[0]?.tenantId ?? null;
    if (requestedTenantId) {
      if (!memberships.some((m) => m.tenantId === requestedTenantId)) {
        throw new ForbiddenException('Sem acesso a esta loja');
      }
      activeTenantId = requestedTenantId;
    }

    await this.prisma.user.update({
      where: { id: user.id },
      data: { lastLoginAt: new Date() },
    });
    const refresh = await this.sessions.create(user.id, activeTenantId, meta);
    return {
      session: await this.buildSession(user.id, activeTenantId, memberships),
      refreshToken: refresh.token,
      refreshExpiresAt: refresh.expiresAt,
    };
  }

  async refresh(rawToken: string, meta: ClientMeta): Promise<IssuedSession> {
    const rotated = await this.sessions.rotate(rawToken, meta);
    const memberships = await this.loadMemberships(rotated.userId);
    // A loja ativa pode ter deixado de ser acessível desde o login.
    const activeTenantId = memberships.some(
      (m) => m.tenantId === rotated.activeTenantId,
    )
      ? rotated.activeTenantId
      : (memberships[0]?.tenantId ?? null);

    return {
      session: await this.buildSession(
        rotated.userId,
        activeTenantId,
        memberships,
      ),
      refreshToken: rotated.refresh.token,
      refreshExpiresAt: rotated.refresh.expiresAt,
    };
  }

  async switchTenant(
    userId: string,
    rawRefreshToken: string,
    tenantId: string,
  ): Promise<SessionView> {
    const memberships = await this.loadMemberships(userId);
    if (!memberships.some((m) => m.tenantId === tenantId)) {
      throw new ForbiddenException('Sem acesso a esta loja');
    }
    await this.sessions.setActiveTenant(rawRefreshToken, userId, tenantId);
    return this.buildSession(userId, tenantId, memberships);
  }

  async me(
    userId: string,
    activeTenantId: string | null,
  ): Promise<Omit<SessionView, 'accessToken' | 'expiresIn'>> {
    const memberships = await this.loadMemberships(userId);
    const session = await this.buildSession(
      userId,
      activeTenantId,
      memberships,
    );
    return {
      user: session.user,
      memberships: session.memberships,
      activeTenantId: session.activeTenantId,
    };
  }

  logout(rawToken: string): Promise<void> {
    return this.sessions.revoke(rawToken);
  }

  /** Lojas acessíveis ao usuário (exclui lojas canceladas). */
  private async loadMemberships(userId: string): Promise<MembershipView[]> {
    const rows = await this.prisma.membership.findMany({
      where: { userId, tenant: { status: { not: TenantStatus.CANCELED } } },
      select: {
        role: true,
        tenant: { select: { id: true, name: true, slug: true } },
      },
      orderBy: { createdAt: 'asc' },
    });
    return rows.map((row) => ({
      tenantId: row.tenant.id,
      tenantName: row.tenant.name,
      tenantSlug: row.tenant.slug,
      role: row.role,
    }));
  }

  private async buildSession(
    userId: string,
    activeTenantId: string | null,
    memberships: MembershipView[],
  ): Promise<SessionView> {
    const user = await this.prisma.user.findUniqueOrThrow({
      where: { id: userId },
      select: { id: true, email: true, name: true, platformRole: true },
    });
    const payload: AccessTokenPayload = { sub: user.id };
    if (user.platformRole) payload.pr = user.platformRole;
    if (activeTenantId) payload.tid = activeTenantId;

    return {
      accessToken: await this.jwt.signAsync(payload),
      expiresIn: this.config.get('JWT_ACCESS_TTL_SECONDS', { infer: true }),
      user,
      memberships,
      activeTenantId,
    };
  }
}
