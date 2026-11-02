import { randomUUID } from 'node:crypto';
import {
  DeleteObjectCommand,
  PutObjectCommand,
  S3Client,
} from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';
import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { Env } from '../../config/env.schema';

export const IMAGE_CONTENT_TYPES = {
  'image/png': 'png',
  'image/jpeg': 'jpg',
  'image/webp': 'webp',
  'image/svg+xml': 'svg',
  'image/x-icon': 'ico',
} as const;
export type ImageContentType = keyof typeof IMAGE_CONTENT_TYPES;

/** Tamanho máximo aceito por upload de imagem (5 MB). */
export const MAX_IMAGE_BYTES = 5 * 1024 * 1024;

export interface PresignedUpload {
  key: string;
  uploadUrl: string;
  /** Cabeçalhos que o navegador deve enviar no PUT. */
  headers: Record<string, string>;
  publicUrl: string;
  expiresIn: number;
}

/**
 * Storage S3-compatible. O navegador envia o arquivo direto ao bucket por URL
 * pré-assinada; a API só guarda a chave. Chaves sempre começam por
 * `tenants/<tenantId>/`, o que permite validar a quem um objeto pertence.
 */
@Injectable()
export class StorageService {
  private readonly logger = new Logger(StorageService.name);
  private readonly client: S3Client;
  private readonly bucket: string;
  private readonly publicUrl: string;

  constructor(config: ConfigService<Env, true>) {
    this.client = new S3Client({
      endpoint: config.get('S3_ENDPOINT', { infer: true }),
      region: config.get('S3_REGION', { infer: true }),
      forcePathStyle: config.get('S3_FORCE_PATH_STYLE', { infer: true }),
      credentials: {
        accessKeyId: config.get('S3_ACCESS_KEY', { infer: true }),
        secretAccessKey: config.get('S3_SECRET_KEY', { infer: true }),
      },
    });
    this.bucket = config.get('S3_BUCKET', { infer: true });
    this.publicUrl = config.get('S3_PUBLIC_URL', { infer: true });
  }

  tenantPrefix(tenantId: string): string {
    return `tenants/${tenantId}/`;
  }

  /** true se a chave pertence à loja (impede apontar para arquivo de outra loja). */
  belongsToTenant(key: string, tenantId: string): boolean {
    return key.startsWith(this.tenantPrefix(tenantId)) && !key.includes('..');
  }

  publicUrlFor(key: string | null | undefined): string | null {
    return key ? `${this.publicUrl}/${key}` : null;
  }

  /**
   * Remove o objeto do bucket. Melhor esforço: falha no storage não desfaz a
   * operação no banco (fica um arquivo órfão, apenas registrado no log).
   */
  async deleteObject(key: string): Promise<void> {
    try {
      await this.client.send(
        new DeleteObjectCommand({ Bucket: this.bucket, Key: key }),
      );
    } catch (error) {
      this.logger.warn(
        `Não foi possível remover ${key} do storage: ${String(error)}`,
      );
    }
  }

  async presignImageUpload(
    tenantId: string,
    folder: string,
    contentType: ImageContentType,
  ): Promise<PresignedUpload> {
    const key = `${this.tenantPrefix(tenantId)}${folder}/${randomUUID()}.${IMAGE_CONTENT_TYPES[contentType]}`;
    const expiresIn = 300;
    const uploadUrl = await getSignedUrl(
      this.client,
      new PutObjectCommand({
        Bucket: this.bucket,
        Key: key,
        ContentType: contentType,
      }),
      { expiresIn },
    );
    return {
      key,
      uploadUrl,
      headers: { 'Content-Type': contentType },
      publicUrl: `${this.publicUrl}/${key}`,
      expiresIn,
    };
  }
}
