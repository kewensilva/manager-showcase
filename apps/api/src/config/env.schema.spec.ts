import { envSchema } from './env.schema';

const base = {
  DATABASE_URL: 'postgresql://u:p@localhost:5432/db',
  JWT_ACCESS_SECRET: 'x'.repeat(32),
  S3_ENDPOINT: 'http://localhost:9000',
  S3_REGION: 'us-east-1',
  S3_ACCESS_KEY: 'a',
  S3_SECRET_KEY: 'b',
  S3_BUCKET: 'bucket',
  S3_PUBLIC_URL: 'http://localhost:9000/bucket',
  SMTP_HOST: 'localhost',
  SMTP_PORT: '1025',
};

describe('TRUST_PROXY', () => {
  const parse = (value?: string) =>
    envSchema.parse({ ...base, TRUST_PROXY: value }).TRUST_PROXY;

  it('converte booleanos e número de saltos para o Express', () => {
    expect(parse('true')).toBe(true);
    expect(parse('false')).toBe(false);
    expect(parse('1')).toBe(1);
  });

  it('mantém nomes e listas de IPs como texto', () => {
    expect(parse(undefined)).toBe('loopback');
    expect(parse('uniquelocal')).toBe('uniquelocal');
    expect(parse('10.0.0.1, 10.0.0.2')).toBe('10.0.0.1, 10.0.0.2');
  });
});
