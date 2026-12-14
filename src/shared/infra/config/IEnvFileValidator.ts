import { StringValue } from 'ms';

export type TEnvValidatorOutput = {
  NODE_ENV: 'development' | 'production' | 'test';
  APP_NAME: string;
  APP_PORT: number;
  APP_CORS_ORIGIN: string;
  APP_TRUST_PROXY: false | string;
  LOGGER: boolean;
  APP_SECRET: string;
  JWT_SECRET: string;
  JWT_EXPIRES_IN: StringValue;
  JWT_ISSUER: string;
  JWT_AUDIENCE: string;
  MAIL_HOST: string;
  MAIL_PORT: number;
  MAIL_USER: string;
  MAIL_PASS: string;
  MAIL_TLS: boolean;
  MAIL_FROM: string;
  POSTGRES_USER: string;
  POSTGRES_PASSWORD: string;
  POSTGRES_HOST: string;
  POSTGRES_PORT: number;
  POSTGRES_DB: string;
  POSTGRES_SSLMODE: string | false;
  /** Montado a partir das variáveis POSTGRES_*. */
  DATABASE_URL: string;
};

export interface IEnvFileValidator {
  execute(input: any): TEnvValidatorOutput;
}
