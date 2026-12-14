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

  it('should name the .env in the error message', () => {
    expect(() =>
      new EnvFileValidator().execute({ ...validEnv, APP_NAME: '' }),
    ).toThrow(
      expect.objectContaining({ name: 'ValidationError', message: 'EnvFileValidator' }),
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

  // As conversões que o env.ts fazia antes de chamar o validador: o
  // process.env agora é passado direto, só com strings.
  describe('raw process.env values', () => {
    const parse = (changes: Record<string, string | undefined>) =>
      new EnvFileValidator().execute({ ...validEnv, ...changes });

    it.each([
      [undefined, 3000],
      ['abc', 3000],
      ['8080', 8080],
    ])('should read APP_PORT = %s as %s', (value, expected) => {
      expect(parse({ APP_PORT: value }).APP_PORT).toBe(expected);
    });

    it('should reject an empty APP_PORT, read as 0', () => {
      expect(() => parse({ APP_PORT: '' })).toThrow(
        expect.objectContaining({
          errors: expect.objectContaining({ APP_PORT: expect.any(Array) }),
        }),
      );
    });

    it.each([
      ['true', true],
      ['false', false],
      ['TRUE', false],
      ['1', false],
      [undefined, false],
    ])('should read LOGGER and MAIL_TLS = %s as %s', (value, expected) => {
      const env = parse({ LOGGER: value, MAIL_TLS: value });
      expect(env.LOGGER).toBe(expected);
      expect(env.MAIL_TLS).toBe(expected);
    });

    it.each([
      [undefined, '1h'],
      ['', '1h'],
      ['15m', '15m'],
    ])('should read JWT_EXPIRES_IN = %s as %s', (value, expected) => {
      expect(parse({ JWT_EXPIRES_IN: value }).JWT_EXPIRES_IN).toBe(expected);
    });

    it('should read MAIL_PORT from a string', () => {
      expect(parse({ MAIL_PORT: '587' }).MAIL_PORT).toBe(587);
    });
  });
});
