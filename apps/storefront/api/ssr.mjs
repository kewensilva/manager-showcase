// Função serverless do SSR das vitrines na Vercel. O build (vercel.json)
// copia dist/apps/storefront para ./dist; os arquivos estáticos saem de
// dist/browser pela CDN e o restante cai aqui.
export { reqHandler as default } from '../dist/server/server.mjs';
