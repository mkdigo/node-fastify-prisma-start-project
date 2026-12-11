import { EnvFileValidator } from './EnvFileValidator.js';

describe('EnvFileValidator', () => {
  const validEnv = {
    NODE_ENV: 'test',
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
    DATABASE_URL: 'postgresql://admin:admin@localhost:5432/accounting',
  };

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

  it.each(['JWT_SECRET', 'APP_SECRET', 'JWT_ISSUER', 'JWT_AUDIENCE'])(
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

  it.each(['JWT_SECRET', 'APP_SECRET', 'JWT_ISSUER', 'JWT_AUDIENCE'])('should reject a missing %s', (key) => {
    expect(() =>
      new EnvFileValidator().execute({ ...validEnv, [key]: undefined }),
    ).toThrow(
      expect.objectContaining({
        errors: expect.objectContaining({ [key]: expect.any(Array) }),
      }),
    );
  });
});
