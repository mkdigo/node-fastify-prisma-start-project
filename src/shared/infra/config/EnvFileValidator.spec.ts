import { EnvFileValidator } from './EnvFileValidator.js';

describe('EnvFileValidator', () => {
  const validEnv = {
    NODE_ENV: 'test',
    APP_NAME: 'My App',
    APP_PORT: 3000,
    LOGGER: false,
    APP_SECRET: 'a'.repeat(32),
    APP_CORS_ORIGIN: 'http://localhost:5173',
    JWT_SECRET: 'b'.repeat(32),
    JWT_EXPIRES_IN: '1h',
    JWT_ISSUER: 'my-api',
    JWT_AUDIENCE: 'my-api:test',
    MAIL_HOST: 'smtp.example.com',
    MAIL_PORT: 587,
    MAIL_USER: 'user',
    MAIL_PASS: 'pass',
    MAIL_TLS: false,
    MAIL_FROM: 'no-reply@example.com',
    POSTGRES_USER: 'admin',
    POSTGRES_PASSWORD: 'admin',
    POSTGRES_HOST: 'localhost',
    POSTGRES_PORT: '5432',
    POSTGRES_DB: 'accounting',
  };

  it('should build DATABASE_URL from the POSTGRES_* variables', () => {
    const env = new EnvFileValidator().execute({
      ...validEnv,
      POSTGRES_PASSWORD: 'p@ss/word',
      POSTGRES_SSLMODE: 'require',
    });
    expect(env.DATABASE_URL).toBe(
      'postgresql://admin:p%40ss%2Fword@localhost:5432/accounting?sslmode=require',
    );
    expect(env.POSTGRES_PORT).toBe(5432);
  });

  it.each([
    ['POSTGRES_PORT', 'abc'],
    ['POSTGRES_PORT', '70000'],
    ['POSTGRES_SSLMODE', 'yes'],
    ['POSTGRES_HOST', ''],
    ['POSTGRES_PASSWORD', ''],
  ])('should reject %s = "%s"', (key, value) => {
    expect(() =>
      new EnvFileValidator().execute({ ...validEnv, [key]: value }),
    ).toThrow(
      expect.objectContaining({
        errors: expect.objectContaining({ [key]: expect.any(Array) }),
      }),
    );
  });

  it('should accept secrets with 32 characters or more', () => {
    expect(() => new EnvFileValidator().execute(validEnv)).not.toThrow();
  });

  it.each(['JWT_SECRET', 'APP_SECRET'])(
    'should reject a %s shorter than 32 characters',
    (key) => {
      expect(() =>
        new EnvFileValidator().execute({ ...validEnv, [key]: 'x'.repeat(31) }),
      ).toThrow(
        expect.objectContaining({
          errors: expect.objectContaining({ [key]: expect.any(Array) }),
        }),
      );
    },
  );

  it.each(['JWT_SECRET', 'APP_SECRET', 'JWT_ISSUER', 'JWT_AUDIENCE', 'APP_NAME'])(
    'should reject an empty %s',
    (key) => {
      expect(() =>
        new EnvFileValidator().execute({ ...validEnv, [key]: '  ' }),
      ).toThrow(
        expect.objectContaining({
          errors: expect.objectContaining({ [key]: expect.any(Array) }),
        }),
      );
    },
  );

  it.each(['JWT_SECRET', 'APP_SECRET', 'JWT_ISSUER', 'JWT_AUDIENCE', 'APP_NAME'])('should reject a missing %s', (key) => {
    expect(() =>
      new EnvFileValidator().execute({ ...validEnv, [key]: undefined }),
    ).toThrow(
      expect.objectContaining({
        errors: expect.objectContaining({ [key]: expect.any(Array) }),
      }),
    );
  });
});
