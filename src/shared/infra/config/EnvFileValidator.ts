import { StringValue } from 'ms';
import {
  IEnvFileValidator,
  TEnvValidatorOutput,
} from '#shared/infra/config/IEnvFileValidator.js';
import { Validator } from './Validator.js';
import { DatabaseUrl } from '#shared/infra/config/DatabaseUrl.js';

export class EnvFileValidator extends Validator implements IEnvFileValidator {
  public execute(input: any): TEnvValidatorOutput {
    const schema = this.z.object({
      NODE_ENV: this.z.literal(['development', 'production', 'test']),
      APP_NAME: this.z.string().trim().min(1),
      // Ausente ou não numérico: 3000.
      APP_PORT: this.z.preprocess(
        (value) => (isNaN(Number(value)) ? 3000 : Number(value)),
        this.z.number().gte(1),
      ),
      LOGGER: this.flag(),
      // Gerado por npm run app:secret (128 caracteres).
      APP_SECRET: this.z.string().trim().min(32),
      APP_CORS_ORIGIN: this.z.string().trim().min(1),
      // Lista de IPs/CIDRs confiáveis, separados por vírgula, ou nomes
      // predefinidos do Fastify (ex.: "loopback").
      // Não são aceitos "true" nem número de proxies: os dois permitiriam
      // que um cliente falsificasse o IP via X-Forwarded-For (o Fastify
      // desativou a contagem de proxies a partir da 5.12.9).
      APP_TRUST_PROXY: this.z
        .string()
        .trim()
        .optional()
        .refine((value) => value !== 'true' && !/^\d+$/.test(value ?? ''), {
          message:
            'Use a list of trusted IPs/CIDRs (e.g. "loopback" or "10.0.0.0/8") instead of "true" or a number of proxies.',
        })
        .transform((value) => {
          if (!value || value === 'false') return false;
          return value;
        }),
      // Gerado por npm run jwt:secret (128 caracteres).
      JWT_SECRET: this.z.string().trim().min(32),
      // Ausente ou vazio: 1h.
      JWT_EXPIRES_IN: this.z.preprocess(
        (value) => value || '1h',
        this.z
          .string()
          .trim()
          .min(2)
          .transform((value) => value as StringValue),
      ),
      JWT_ISSUER: this.z.string().trim().min(1),
      JWT_AUDIENCE: this.z.string().trim().min(1),
      MAIL_HOST: this.z.string().trim().min(3),
      MAIL_PORT: this.z.coerce.number().gte(1),
      MAIL_USER: this.z.string().trim().min(3),
      MAIL_PASS: this.z.string().trim().min(3),
      MAIL_TLS: this.flag(),
      MAIL_FROM: this.z.string().trim().min(3),
      POSTGRES_USER: this.z.string().trim().min(1),
      POSTGRES_PASSWORD: this.z.string().min(1),
      POSTGRES_HOST: this.z.string().trim().min(1),
      POSTGRES_PORT: this.z.coerce.number().int().min(1).max(65535),
      POSTGRES_DB: this.z.string().trim().min(1),
      POSTGRES_SSLMODE: this.z
        .literal(['', 'disable', 'allow', 'prefer', 'require', 'verify-ca', 'verify-full'])
        .optional()
        .transform((value) => value || false),
    });

    const result = schema.safeParse(input);

    if (!result.success) throw this.parseError(result.error, 'EnvFileValidator');

    return { ...result.data, DATABASE_URL: DatabaseUrl.build(result.data) };
  }

  /** Só 'true' (ou true) liga; qualquer outro valor desliga. */
  private flag() {
    return this.z.preprocess((value) => value === true || value === 'true', this.z.boolean());
  }
}
