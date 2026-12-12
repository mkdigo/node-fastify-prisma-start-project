import { StringValue } from 'ms';
import { ValidatorFactory } from './infra/factories/ValidatorFactory.js';

const NODE_ENV = process.env.NODE_ENV;
const APP_NAME = process.env.APP_NAME;
const APP_PORT = !isNaN(Number(process.env.APP_PORT))
  ? Number(process.env.APP_PORT)
  : 3000;
const APP_CORS_ORIGIN = process.env.APP_CORS_ORIGIN;
const APP_TRUST_PROXY = process.env.APP_TRUST_PROXY;
const LOGGER = process.env.LOGGER === 'true' ? true : false;
const APP_SECRET = process.env.APP_SECRET;
const JWT_SECRET = process.env.JWT_SECRET;
const JWT_EXPIRES_IN: StringValue =
  (process.env.JWT_EXPIRES_IN as StringValue) || '1h';
const JWT_ISSUER = process.env.JWT_ISSUER;
const JWT_AUDIENCE = process.env.JWT_AUDIENCE;

const MAIL_HOST = process.env.MAIL_HOST;
const MAIL_PORT = process.env.MAIL_PORT;
const MAIL_USER = process.env.MAIL_USER;
const MAIL_PASS = process.env.MAIL_PASS;
const MAIL_TLS = process.env.MAIL_TLS === 'true' ? true : false;
const MAIL_FROM = process.env.MAIL_FROM;

const POSTGRES_USER = process.env.POSTGRES_USER;
const POSTGRES_PASSWORD = process.env.POSTGRES_PASSWORD;
const POSTGRES_HOST = process.env.POSTGRES_HOST;
const POSTGRES_PORT = process.env.POSTGRES_PORT;
const POSTGRES_DB = process.env.POSTGRES_DB;
const POSTGRES_SSLMODE = process.env.POSTGRES_SSLMODE;

const data = {
  NODE_ENV,
  APP_NAME,
  APP_PORT,
  APP_CORS_ORIGIN,
  APP_TRUST_PROXY,
  LOGGER,
  APP_SECRET,
  JWT_SECRET,
  JWT_EXPIRES_IN,
  JWT_ISSUER,
  JWT_AUDIENCE,
  MAIL_HOST,
  MAIL_PORT,
  MAIL_USER,
  MAIL_PASS,
  MAIL_TLS,
  MAIL_FROM,
  POSTGRES_USER,
  POSTGRES_PASSWORD,
  POSTGRES_HOST,
  POSTGRES_PORT,
  POSTGRES_DB,
  POSTGRES_SSLMODE,
};

const envFileValidator = ValidatorFactory.getEnvFileValidator();

const env = envFileValidator.execute(data);

export { env };
