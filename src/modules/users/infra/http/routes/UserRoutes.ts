import { ZodTypeProvider } from 'fastify-type-provider-zod';
import { TServer } from '#shared/infra/http/HttpServer.js';
import { IHttpRoutes } from '#shared/infra/http/IHttpRoutes.js';
import { RateLimits } from '#shared/infra/http/rate-limit/RateLimits.js';
import type { AuthMiddleware } from '#modules/auth/index.js';
import { UserController } from '#modules/users/infra/http/controllers/UserController.js';
import { UserSchemas } from '#modules/users/infra/http/schemas/UserSchemas.js';

export class UserRoutes implements IHttpRoutes {
  constructor(
    private readonly controller: UserController,
    private readonly authMiddleware: AuthMiddleware,
  ) {}

  public register(server: TServer, rateLimits: RateLimits): void {
    this.publicRoutes(server, rateLimits);
    server.register(this.privateRoutes);
    server.register(this.passwordResetRoute);
  }

  private publicRoutes(server: TServer, rateLimits: RateLimits): void {
    const { controller } = this;

    server
      .withTypeProvider<ZodTypeProvider>()
      .post(
        '/users',
        { ...UserSchemas.create, preHandler: rateLimits.register },
        controller.create,
      );
    server
      .withTypeProvider<ZodTypeProvider>()
      .post(
        '/codes/email-verify',
        { ...UserSchemas.emailVerifySendCode, preHandler: rateLimits.codeSend },
        controller.emailVerifySendCode,
      );
    server
      .withTypeProvider<ZodTypeProvider>()
      .post(
        '/users/email-verify',
        { ...UserSchemas.emailVerify, preHandler: rateLimits.codeVerify },
        controller.emailVerify,
      );
  }

  /** Só com o token de acesso. */
  private privateRoutes = (server: TServer) => {
    const { controller } = this;
    server.decorateRequest('auth', null);
    server.addHook('preHandler', this.authMiddleware.defaultLogin);

    server
      .withTypeProvider<ZodTypeProvider>()
      .get('/me', UserSchemas.me, controller.me);
    server
      .withTypeProvider<ZodTypeProvider>()
      .put('/users/:userId', UserSchemas.update, controller.update);
    server
      .withTypeProvider<ZodTypeProvider>()
      .delete('/users/:userId', UserSchemas.delete, controller.delete);
  };

  /** Só com o token de redefinição de senha. */
  private passwordResetRoute = (server: TServer) => {
    server.decorateRequest('auth', null);
    server.addHook('preHandler', this.authMiddleware.passwordReset);

    server
      .withTypeProvider<ZodTypeProvider>()
      .post(
        '/users/password-reset',
        UserSchemas.passwordReset,
        this.controller.passwordReset,
      );
  };
}
