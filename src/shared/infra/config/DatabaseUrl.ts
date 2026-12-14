// Usado pelo env.ts e pelo prisma.config.ts: não deve importar nada do projeto.

export type TDatabaseConfig = {
  POSTGRES_USER?: string;
  POSTGRES_PASSWORD?: string;
  POSTGRES_HOST?: string;
  POSTGRES_PORT?: string | number;
  POSTGRES_DB?: string;
  POSTGRES_SSLMODE?: string | false;
};

export class DatabaseUrl {
  private static readonly required = [
    'POSTGRES_USER',
    'POSTGRES_PASSWORD',
    'POSTGRES_HOST',
    'POSTGRES_PORT',
    'POSTGRES_DB',
  ] as const;

  public static build(config: TDatabaseConfig): string {
    const missing = this.required.filter((key) => !String(config[key] ?? '').trim());
    if (missing.length)
      throw new Error(`Missing database variables: ${missing.join(', ')}`);

    const user = encodeURIComponent(config.POSTGRES_USER!);
    const password = encodeURIComponent(config.POSTGRES_PASSWORD!);
    const database = encodeURIComponent(config.POSTGRES_DB!);
    const url = `postgresql://${user}:${password}@${config.POSTGRES_HOST}:${config.POSTGRES_PORT}/${database}`;

    return config.POSTGRES_SSLMODE
      ? `${url}?sslmode=${encodeURIComponent(config.POSTGRES_SSLMODE)}`
      : url;
  }
}
