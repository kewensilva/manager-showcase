/**
 * Testes e2e da API contra um PostgreSQL real.
 * O banco de E2E_DATABASE_URL é recriado (migrations + seed) a cada execução.
 */
module.exports = {
  displayName: 'api-e2e',
  preset: '../../jest.preset.js',
  testEnvironment: 'node',
  rootDir: '.',
  testMatch: ['<rootDir>/test/**/*.e2e-spec.ts'],
  transform: {
    '^.+\\.[tj]s$': ['ts-jest', { tsconfig: '<rootDir>/tsconfig.spec.json' }],
  },
  moduleFileExtensions: ['ts', 'js', 'html'],
  globalSetup: '<rootDir>/test/global-setup.ts',
  setupFiles: ['<rootDir>/test/setup-env.ts'],
  // Os testes compartilham o mesmo banco.
  maxWorkers: 1,
  testTimeout: 30_000,
};
