# syntax=docker/dockerfile:1.7
# Imagens de produção (VPS). Contexto do build: raiz do repositório.
#   build      monorepo instalado e compilado (Nx)
#   tools      migrations e seed (prisma) — usa o build inteiro
#   api        NestJS só com as dependências de produção
#   storefront Angular SSR (o servidor já sai empacotado)
#   web        Caddy: SSL, painéis estáticos e proxy para api/storefront
# Ver docs/04-architecture/deploy-vps.md.

ARG NODE_IMAGE=node:24.11.1-bookworm-slim

FROM ${NODE_IMAGE} AS base
ENV PNPM_HOME=/pnpm \
    PATH=/pnpm:$PATH \
    CI=true \
    NX_DAEMON=false \
    NX_NO_CLOUD=true \
    NX_TUI=false \
    COREPACK_ENABLE_DOWNLOAD_PROMPT=0
RUN corepack enable
WORKDIR /repo

FROM base AS build
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
RUN --mount=type=cache,id=pnpm,target=/pnpm/store pnpm install --frozen-lockfile
COPY . .
RUN pnpm nx run-many -t build -p api storefront master-admin store-admin \
      --configuration=production \
 && pnpm nx run api:prune --configuration=production

FROM build AS tools
ENV NODE_ENV=production
CMD ["pnpm", "prisma", "migrate", "deploy"]

FROM base AS api
ENV NODE_ENV=production
WORKDIR /app
COPY --from=build /repo/dist/apps/api/ ./
RUN --mount=type=cache,id=pnpm,target=/pnpm/store \
    pnpm install --prod --frozen-lockfile --ignore-scripts
USER node
EXPOSE 3000
CMD ["node", "main.js"]

FROM ${NODE_IMAGE} AS storefront
ENV NODE_ENV=production \
    PORT=4000
WORKDIR /app
COPY --from=build /repo/dist/apps/storefront/ ./
USER node
EXPOSE 4000
CMD ["node", "server/server.mjs"]

FROM caddy:2.10.2-alpine AS web
COPY deploy/Caddyfile /etc/caddy/Caddyfile
COPY --from=build /repo/dist/apps/master-admin/browser /srv/master-admin
COPY --from=build /repo/dist/apps/store-admin/browser /srv/store-admin
