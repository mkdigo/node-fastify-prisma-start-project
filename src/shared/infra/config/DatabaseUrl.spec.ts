import { DatabaseUrl } from './DatabaseUrl.js';

describe('DatabaseUrl', () => {
  const config = {
    POSTGRES_USER: 'admin',
    POSTGRES_PASSWORD: 'admin',
    POSTGRES_HOST: 'localhost',
    POSTGRES_PORT: '5432',
    POSTGRES_DB: 'accounting',
  };

  it('should build the connection URL', () => {
    expect(DatabaseUrl.build(config)).toBe(
      'postgresql://admin:admin@localhost:5432/accounting',
    );
  });

  it('should encode a password with special characters', () => {
    const password = 'p@ss:w/o#r?d%&= é';
    const url = new URL(
      DatabaseUrl.build({ ...config, POSTGRES_PASSWORD: password }),
    );
    expect(decodeURIComponent(url.password)).toBe(password);
    expect(url.hostname).toBe('localhost');
    expect(url.pathname).toBe('/accounting');
  });

  it('should accept hosts with dots and hyphens', () => {
    const url = new URL(
      DatabaseUrl.build({ ...config, POSTGRES_HOST: 'my-db.example.com' }),
    );
    expect(url.hostname).toBe('my-db.example.com');
  });

  it('should add sslmode only when it is set', () => {
    expect(DatabaseUrl.build({ ...config, POSTGRES_SSLMODE: 'require' })).toBe(
      'postgresql://admin:admin@localhost:5432/accounting?sslmode=require',
    );
    expect(DatabaseUrl.build({ ...config, POSTGRES_SSLMODE: '' })).not.toContain(
      'sslmode',
    );
  });

  it('should list the missing variables', () => {
    expect(() =>
      DatabaseUrl.build({ ...config, POSTGRES_PASSWORD: '', POSTGRES_HOST: ' ' }),
    ).toThrow('Missing database variables: POSTGRES_PASSWORD, POSTGRES_HOST');
  });
});
