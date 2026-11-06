import {
  AngularNodeAppEngine,
  createNodeRequestHandler,
  isMainModule,
  writeResponseToNodeResponse,
} from '@angular/ssr/node';
import {
  STOREFRONT_HOST_HEADER,
  type SitemapEntry,
  type StorefrontView,
  normalizeHostname,
  parseTrustProxy,
} from '@manager-showcase/shared/contracts';
import type { StorefrontRequestContext } from '@manager-showcase/storefront/templates';
import express, { type Request, type Response } from 'express';
import helmet from 'helmet';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const serverDistFolder = dirname(fileURLToPath(import.meta.url));
const browserDistFolder = resolve(serverDistFolder, '../browser');

/** API interna (rede privada). Nunca derivada do Host da requisição. */
const API_URL = (
  process.env['API_INTERNAL_URL'] ?? 'http://localhost:3000/api'
).replace(/\/$/, '');
/** Tempo de cache da resolução hostname → loja. */
const STORE_TTL_MS = Number(process.env['STORE_CACHE_TTL_MS'] ?? 30_000);
const MISS_TTL_MS = 10_000;

const app = express();
// Atrás de proxy/CDN, define de quem confiar X-Forwarded-For (IP do visitante).
app.set(
  'trust proxy',
  parseTrustProxy(process.env['TRUST_PROXY'] ?? 'loopback'),
);
app.disable('x-powered-by');
// Headers de segurança. Sem CSP por enquanto: o SSR do Angular injeta
// estilos e o script de event replay inline (exigiria nonce por requisição).
app.use(
  helmet({
    contentSecurityPolicy: false,
    // Imagens vêm do storage (outra origem).
    crossOriginEmbedderPolicy: false,
    referrerPolicy: { policy: 'strict-origin-when-cross-origin' },
  }),
);

/**
 * Saúde do processo, sem depender de loja nem de banco: usada para saber se o
 * servidor subiu (testes, monitoramento). Responde em qualquer host.
 */
app.get('/__health', (_req, res) => {
  res.set('Cache-Control', 'no-store').json({ status: 'ok' });
});

/**
 * Qualquer host é aceito pelo Angular porque lojas usam domínios próprios
 * desconhecidos no build. A validação acontece antes: só hostnames com
 * vitrine publicada chegam à renderização, e as chamadas à API usam
 * API_INTERNAL_URL (não o Host), o que fecha o risco de SSRF.
 */
const angularApp = new AngularNodeAppEngine({ allowedHosts: ['*'] });

// ─── Resolução da loja ──────────────────────────────────────────────────────

const storeCache = new Map<
  string,
  { view: StorefrontView | null; expires: number }
>();

/**
 * Segredo compartilhado com a API (INTERNAL_API_SECRET). Com ele, a API
 * confia no `x-client-ip` mesmo quando o X-Forwarded-For é reescrito no
 * caminho (Vercel); sem ele, vale só o X-Forwarded-For (TRUST_PROXY).
 */
const INTERNAL_API_SECRET = process.env['INTERNAL_API_SECRET'] || undefined;

/** Cabeçalhos com o IP do visitante para rate limit e auditoria na API. */
function clientIpHeaders(req: Request): Record<string, string> {
  if (!req.ip) return {};
  return {
    'X-Forwarded-For': req.ip,
    ...(INTERNAL_API_SECRET
      ? { 'x-client-ip': req.ip, 'x-internal-secret': INTERNAL_API_SECRET }
      : {}),
  };
}

function apiHeaders(host: string, req: Request): Record<string, string> {
  return { [STOREFRONT_HOST_HEADER]: host, ...clientIpHeaders(req) };
}

async function resolveStore(
  host: string,
  req: Request,
): Promise<StorefrontView | null> {
  const cached = storeCache.get(host);
  if (cached && cached.expires > Date.now()) return cached.view;

  const response = await fetch(`${API_URL}/public/storefront`, {
    headers: apiHeaders(host, req),
  });
  if (!response.ok && response.status !== 404) {
    throw new Error(`API respondeu ${response.status} ao resolver ${host}`);
  }
  const view = response.ok ? ((await response.json()) as StorefrontView) : null;
  storeCache.set(host, {
    view,
    expires: Date.now() + (view ? STORE_TTL_MS : MISS_TTL_MS),
  });
  if (storeCache.size > 5000)
    storeCache.delete(storeCache.keys().next().value as string);
  return view;
}

function hostOf(req: Request): string | null {
  return normalizeHostname(req.hostname);
}

const NOT_FOUND_HTML = `<!doctype html><html lang="pt-BR"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex">
<title>Loja não encontrada</title><style>body{font-family:system-ui,sans-serif;display:grid;place-items:center;min-height:100vh;margin:0;color:#334155}main{text-align:center;padding:16px}</style>
</head><body><main><h1>Loja não encontrada</h1><p>Este endereço não corresponde a uma vitrine ativa.</p></main></body></html>`;

function notFound(res: Response): void {
  res
    .status(404)
    .type('html')
    .set('Cache-Control', 'no-store')
    .send(NOT_FOUND_HTML);
}

// ─── API pública (mesmo domínio da loja) ────────────────────────────────────

/** Repassa /api/public/* à API, com o hostname validado da loja. */
app.use(
  '/api/public',
  express.json({ limit: '16kb' }),
  async (req, res, next) => {
    try {
      const host = hostOf(req);
      if (!host || !(await resolveStore(host, req))) {
        res
          .status(404)
          .json({ statusCode: 404, message: 'Loja não encontrada' });
        return;
      }
      const hasBody = req.method !== 'GET' && req.method !== 'HEAD';
      // Portal do cliente: a sessão vai e volta no cookie do domínio da loja.
      const portal = req.path.startsWith('/customer/');
      const response = await fetch(`${API_URL}/public${req.url}`, {
        method: req.method,
        headers: {
          ...apiHeaders(host, req),
          ...(hasBody ? { 'Content-Type': 'application/json' } : {}),
          ...(portal && req.headers.cookie
            ? { Cookie: req.headers.cookie }
            : {}),
        },
        body: hasBody ? JSON.stringify(req.body ?? {}) : undefined,
      });
      res.status(response.status);
      for (const header of ['content-type', 'cache-control', 'retry-after']) {
        const value = response.headers.get(header);
        if (value) res.set(header, value);
      }
      if (portal) {
        const cookies = response.headers.getSetCookie();
        if (cookies.length) res.set('Set-Cookie', cookies);
      }
      res.send(Buffer.from(await response.arrayBuffer()));
    } catch (error) {
      next(error);
    }
  },
);

// ─── SEO por loja ───────────────────────────────────────────────────────────

app.get('/robots.txt', async (req, res, next) => {
  try {
    const host = hostOf(req);
    const store = host ? await resolveStore(host, req) : null;
    if (!store) return notFound(res);
    res
      .type('text/plain')
      .set('Cache-Control', 'public, max-age=3600')
      .send(
        `User-agent: *\nAllow: /\nSitemap: ${store.seo.canonicalOrigin}/sitemap.xml\n`,
      );
  } catch (error) {
    next(error);
  }
});

app.get('/sitemap.xml', async (req, res, next) => {
  try {
    const host = hostOf(req);
    const store = host ? await resolveStore(host, req) : null;
    if (!store || !host) return notFound(res);
    const response = await fetch(`${API_URL}/public/sitemap`, {
      headers: apiHeaders(host, req),
    });
    if (!response.ok) return notFound(res);
    const entries = (await response.json()) as SitemapEntry[];
    const escape = (value: string) =>
      value.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
    const urls = entries
      .map(
        (e) =>
          `<url><loc>${escape(store.seo.canonicalOrigin + e.path)}</loc><lastmod>${e.updatedAt.slice(0, 10)}</lastmod></url>`,
      )
      .join('');
    res
      .type('application/xml')
      .set('Cache-Control', 'public, max-age=3600')
      .send(
        `<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${urls}</urlset>`,
      );
  } catch (error) {
    next(error);
  }
});

// ─── Arquivos estáticos e renderização ──────────────────────────────────────

app.use(
  express.static(browserDistFolder, {
    maxAge: '1y',
    index: false,
    redirect: false,
  }),
);

app.use(async (req, res, next) => {
  try {
    const host = hostOf(req);
    const store = host ? await resolveStore(host, req) : null;
    if (!store || !host) return notFound(res);

    const context: StorefrontRequestContext = {
      storefront: store,
      host,
      apiUrl: API_URL,
      clientIp: req.ip,
      apiHeaders: clientIpHeaders(req),
    };
    const response = await angularApp.handle(req, context);
    if (!response) return next();
    // HTML varia por loja: caches compartilhados devem separar por Host.
    response.headers.set('Vary', 'Host');
    await writeResponseToNodeResponse(response, res);
  } catch (error) {
    next(error);
  }
});

/**
 * Start the server if this module is the main entry point, or it is ran via PM2.
 * The server listens on the port defined by the `PORT` environment variable, or defaults to 4000.
 */
if (isMainModule(import.meta.url) || process.env['pm_id']) {
  const port = process.env['PORT'] || 4000;
  const server = app.listen(port, async (error?: Error) => {
    if (error) {
      throw error;
    }

    console.log(`Vitrines em http://<loja>.localhost:${port}`);
    // Set when Nx waits for this server to be ready
    if (process.env['NX_READY_SIGNAL_SOCKET']) {
      try {
        // Function keeps TypeScript and bundlers from rewriting or bundling the import
        const load = new Function('s', 'return import(s)') as (
          s: string,
        ) => Promise<{ emitReadySignal(server: unknown): boolean }>;
        (await load('@nx/js/ready-signal')).emitReadySignal(server);
      } catch {
        // @nx/js isn't installed
      }
    }
  });
}

/**
 * Request handler used by the Angular CLI (for dev-server and during build) or Firebase Cloud Functions.
 */
export const reqHandler = createNodeRequestHandler(app);
