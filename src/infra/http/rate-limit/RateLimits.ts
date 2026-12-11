import { FastifyRequest, preHandlerHookHandler } from 'fastify';
import { CreateRateLimitOptions } from '@fastify/rate-limit';
import { TServer } from '../HttpServer.js';
import { Exception } from '#/Exception.js';

type TBody = { email?: unknown; username?: unknown } | undefined;
type TLimiter = ReturnType<TServer['createRateLimit']>;

/**
 * Limites de requisição das rotas sensíveis (login e códigos de segurança),
 * aplicados além do limite global por IP registrado no HttpServer.
 *
 * Cada rota pode ter vários limites (ex.: por e-mail e por IP); todos são
 * verificados. Os limites rodam como preHandler, depois da validação do body,
 * para poderem usar o e-mail/username na chave. Reutilizar o mesmo limite em
 * várias rotas faz com que elas compartilhem o contador.
 *
 * Usa createRateLimit em vez de rateLimit(): os handlers de rateLimit() são
 * ignorados quando outro limite (como o global) já rodou na requisição.
 *
 * Os contadores ficam em memória: com mais de uma instância da API é preciso
 * configurar um store compartilhado (Redis) no registro do plugin.
 */
export class RateLimits {
  /** Login: por IP + username e por IP. */
  public readonly login: preHandlerHookHandler;
  /** Envio de códigos por e-mail: por e-mail (evita e-mail bombing) e por IP. */
  public readonly codeSend: preHandlerHookHandler;
  /** Validação de códigos: por IP + e-mail e por IP. */
  public readonly codeVerify: preHandlerHookHandler;
  /** Criação de contas: por IP. */
  public readonly register: preHandlerHookHandler;

  constructor(private server: TServer) {
    this.login = this.guard([
      this.limiter(5, '1 minute', (request) =>
        `login:${request.ip}:${this.bodyField(request, 'username')}`,
      ),
      this.limiter(20, '1 minute', (request) => `login:${request.ip}`),
    ]);

    this.codeSend = this.guard([
      this.limiter(3, '10 minutes', (request) =>
        `code-send:${this.bodyField(request, 'email')}`,
      ),
      this.limiter(10, '10 minutes', (request) => `code-send:${request.ip}`),
    ]);

    this.codeVerify = this.guard([
      this.limiter(5, '1 minute', (request) =>
        `code-verify:${request.ip}:${this.bodyField(request, 'email')}`,
      ),
      this.limiter(20, '1 minute', (request) => `code-verify:${request.ip}`),
    ]);

    this.register = this.guard([
      this.limiter(10, '1 hour', (request) => `register:${request.ip}`),
    ]);
  }

  private limiter(
    max: number,
    timeWindow: string,
    keyGenerator: CreateRateLimitOptions['keyGenerator'],
  ): TLimiter {
    return this.server.createRateLimit({ max, timeWindow, keyGenerator });
  }

  /** Verifica todos os limites e rejeita com 429 no primeiro excedido. */
  private guard(limiters: TLimiter[]): preHandlerHookHandler {
    return async (request, reply) => {
      for (const limiter of limiters) {
        const result = await limiter(request);
        if (!result.isAllowed && result.isExceeded) {
          reply.header('retry-after', result.ttlInSeconds);
          throw new Exception({
            code: 429,
            message: `Too many requests. Try again in ${result.ttlInSeconds} seconds.`,
          });
        }
      }
    };
  }

  private bodyField(request: FastifyRequest, field: keyof NonNullable<TBody>) {
    const value = (request.body as TBody)?.[field];
    return typeof value === 'string' ? value.trim().toLowerCase() : '';
  }
}
