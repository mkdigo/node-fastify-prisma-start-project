import type { FastifyRequest } from 'fastify';
import { AuthenticationError } from '#shared/domain/errors/AppError.js';

/**
 * Quem fez a requisição. Fica no shared porque todos os módulos o usam
 * (políticas, controllers, log); quem o preenche é o AuthMiddleware do auth.
 */
export type TRequestAuth = {
  tokenId: string;
  sessionId: string;
  user: { id: string };
};

declare module 'fastify' {
  interface FastifyRequest {
    // null nas rotas protegidas até o middleware rodar (decorateRequest).
    auth?: TRequestAuth | null;
  }
}

export class RequestAuth {
  /** Para handlers de rotas protegidas: 401 se o middleware não preencheu. */
  public static require(request: FastifyRequest): TRequestAuth {
    if (!request.auth) throw new AuthenticationError('Unauthorized');
    return request.auth;
  }
}
