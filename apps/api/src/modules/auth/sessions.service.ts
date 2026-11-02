import { randomUUID } from 'node:crypto';
import { Injectable, UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { Env } from '../../config/env.schema';
import { PrismaService } from '../../database/prisma.service';
import { UserStatus } from '../../generated/prisma/enums';
import { generateToken, sha256 } from './secrets';

export interface ClientMeta {
  ip?: string;
  userAgent?: string;
}

export interface IssuedRefreshToken {
  token: string;
  expiresAt: Date;
}

const INVALID_SESSION = 'Sessão inválida ou expirada';

/**
 * Refresh tokens opacos com rotação. Cada uso gera um novo token na mesma
 * família; reapresentar um token já rotacionado indica roubo e revoga a
 * família inteira.
 */
@Injectable()
export class SessionsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly config: ConfigService<Env, true>,
  ) {}

  async create(
    userId: string,
    activeTenantId: string | null,
    meta: ClientMeta,
  ): Promise<IssuedRefreshToken> {
    return this.insert(userId, randomUUID(), activeTenantId, meta);
  }

  /**
   * Troca o refresh token por um novo. Retorna o usuário e a loja ativa da
   * sessão para emissão do access token.
   */
  async rotate(rawToken: string, meta: ClientMeta) {
    const current = await this.prisma.refreshToken.findUnique({
      where: { tokenHash: sha256(rawToken) },
      include: { user: { select: { id: true, status: true } } },
    });
    if (!current || current.revokedAt) {
      throw new UnauthorizedException(INVALID_SESSION);
    }
    if (current.rotatedAt) {
      await this.revokeFamily(current.familyId);
      throw new UnauthorizedException(INVALID_SESSION);
    }
    if (current.expiresAt <= new Date()) {
      throw new UnauthorizedException(INVALID_SESSION);
    }
    if (current.user.status !== UserStatus.ACTIVE) {
      await this.revokeFamily(current.familyId);
      throw new UnauthorizedException(INVALID_SESSION);
    }

    // Marca como rotacionado de forma atômica: duas requisições simultâneas
    // com o mesmo token não geram duas sessões.
    const { count } = await this.prisma.refreshToken.updateMany({
      where: { id: current.id, rotatedAt: null, revokedAt: null },
      data: { rotatedAt: new Date() },
    });
    if (count !== 1) {
      await this.revokeFamily(current.familyId);
      throw new UnauthorizedException(INVALID_SESSION);
    }

    const next = await this.insert(
      current.userId,
      current.familyId,
      current.activeTenantId,
      meta,
    );
    return {
      userId: current.userId,
      activeTenantId: current.activeTenantId,
      refresh: next,
    };
  }

  /** Atualiza a loja ativa da sessão do token informado. */
  async setActiveTenant(
    rawToken: string,
    userId: string,
    tenantId: string,
  ): Promise<void> {
    const { count } = await this.prisma.refreshToken.updateMany({
      where: {
        tokenHash: sha256(rawToken),
        userId,
        rotatedAt: null,
        revokedAt: null,
        expiresAt: { gt: new Date() },
      },
      data: { activeTenantId: tenantId },
    });
    if (count !== 1) throw new UnauthorizedException(INVALID_SESSION);
  }

  /** Logout: revoga a sessão (família) do token, se existir. */
  async revoke(rawToken: string): Promise<void> {
    const token = await this.prisma.refreshToken.findUnique({
      where: { tokenHash: sha256(rawToken) },
      select: { familyId: true },
    });
    if (token) await this.revokeFamily(token.familyId);
  }

  /** Revoga todas as sessões do usuário (ex.: bloqueio, troca de senha). */
  async revokeAllForUser(userId: string): Promise<void> {
    await this.prisma.refreshToken.updateMany({
      where: { userId, revokedAt: null },
      data: { revokedAt: new Date() },
    });
  }

  private async revokeFamily(familyId: string): Promise<void> {
    await this.prisma.refreshToken.updateMany({
      where: { familyId, revokedAt: null },
      data: { revokedAt: new Date() },
    });
  }

  private async insert(
    userId: string,
    familyId: string,
    activeTenantId: string | null,
    meta: ClientMeta,
  ): Promise<IssuedRefreshToken> {
    const token = generateToken();
    const ttlDays = this.config.get('REFRESH_TOKEN_TTL_DAYS', { infer: true });
    const expiresAt = new Date(Date.now() + ttlDays * 24 * 60 * 60 * 1000);
    await this.prisma.refreshToken.create({
      data: {
        userId,
        familyId,
        tokenHash: sha256(token),
        activeTenantId,
        expiresAt,
        ip: meta.ip ?? null,
        userAgent: meta.userAgent?.slice(0, 500) ?? null,
      },
    });
    return { token, expiresAt };
  }
}
