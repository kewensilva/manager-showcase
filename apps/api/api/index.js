// Função serverless da API na Vercel. O build (vercel.json) copia
// dist/apps/api-serverless para ./build antes do deploy.
module.exports = require('../build/main.js').default;
