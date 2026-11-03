import { createReadStream, createWriteStream } from 'node:fs';
import { mkdir, rename, stat, unlink } from 'node:fs/promises';
import { dirname } from 'node:path';
import { pipeline } from 'node:stream/promises';
import {
  BadRequestException,
  Controller,
  ForbiddenException,
  Get,
  HttpCode,
  NotFoundException,
  PayloadTooLargeException,
  Put,
  Req,
  Res,
} from '@nestjs/common';
import { SkipThrottle } from '@nestjs/throttler';
import type { Request, Response } from 'express';
import { Public } from '../../common/decorators/public.decorator';
import {
  IMAGE_CONTENT_TYPES,
  MAX_IMAGE_BYTES,
  StorageService,
} from './storage.service';

const PREFIX = '/api/dev-storage/';

/**
 * Arquivos do storage local (STORAGE_DRIVER=local): recebe o PUT da URL
 * assinada e serve as imagens. Fora do modo local, responde 404.
 */
@Public()
@SkipThrottle()
@Controller('dev-storage')
export class DevStorageController {
  constructor(private readonly storage: StorageService) {}

  private resolve(req: Request) {
    const local = this.storage.local;
    if (!local || !req.path.startsWith(PREFIX)) throw new NotFoundException();
    const key = decodeURIComponent(req.path.slice(PREFIX.length));
    const path = local.pathFor(key);
    if (!path) throw new NotFoundException();
    return { local, key, path };
  }

  @Put('*key')
  @HttpCode(200)
  async upload(@Req() req: Request): Promise<void> {
    const { local, key, path } = this.resolve(req);
    const contentType = req.headers['content-type'];
    const expires = Number(req.query['expires']);
    const signature = String(req.query['signature'] ?? '');
    if (!local.verify(key, contentType, expires, signature)) {
      throw new ForbiddenException('Assinatura inválida ou vencida');
    }
    if (!contentType || !Object.hasOwn(IMAGE_CONTENT_TYPES, contentType)) {
      throw new BadRequestException('Tipo de arquivo não permitido');
    }
    if (Number(req.headers['content-length'] ?? 0) > MAX_IMAGE_BYTES) {
      throw new PayloadTooLargeException();
    }

    await mkdir(dirname(path), { recursive: true });
    const partial = `${path}.${process.pid}.part`;
    let received = 0;
    req.on('data', (chunk: Buffer) => {
      received += chunk.length;
      if (received > MAX_IMAGE_BYTES)
        req.destroy(new PayloadTooLargeException());
    });
    try {
      await pipeline(req, createWriteStream(partial));
      await rename(partial, path);
    } catch (error) {
      await unlink(partial).catch(() => undefined);
      throw error instanceof PayloadTooLargeException
        ? error
        : new BadRequestException('Falha no upload');
    }
  }

  @Get('*key')
  async download(@Req() req: Request, @Res() res: Response): Promise<void> {
    const { local, key, path } = this.resolve(req);
    const info = await stat(path).catch(() => null);
    if (!info?.isFile()) throw new NotFoundException();
    res.set({
      'Content-Type': local.contentTypeFor(key),
      'Content-Length': String(info.size),
      'Cache-Control': 'public, max-age=300',
      // As vitrines e os painéis ficam em outras origens.
      'Cross-Origin-Resource-Policy': 'cross-origin',
    });
    await pipeline(createReadStream(path), res);
  }
}
