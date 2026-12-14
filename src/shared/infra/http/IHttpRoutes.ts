import type { TServer } from './HttpServer.js';
import type { RateLimits } from './rate-limit/RateLimits.js';

/** Rotas de um módulo. O HttpServer as registra sem saber quais módulos existem. */
export interface IHttpRoutes {
  /**
   * Recebe um contexto próprio do Fastify. Todos os módulos recebem o mesmo
   * RateLimits: rotas que usam o mesmo limite compartilham o contador.
   */
  register(server: TServer, rateLimits: RateLimits): void;
}
