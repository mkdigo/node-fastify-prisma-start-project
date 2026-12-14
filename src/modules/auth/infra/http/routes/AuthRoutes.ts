import { ZodTypeProvider } from 'fastify-type-provider-zod';
import { TServer } from '#shared/infra/http/HttpServer.js';
import { IHttpRoutes } from '#shared/infra/http/IHttpRoutes.js';
import { RateLimits } from '#shared/infra/http/rate-limit/RateLimits.js';
import { AuthController } from '#modules/auth/infra/http/controllers/AuthController.js';
import { AuthMiddleware } from '#modules/auth/infra/http/middlewares/AuthMiddleware.js';
import { AuthenticationSchemas } from '#modules/auth/infra/http/schemas/AuthenticationSchemas.js';

export class AuthRoutes implements IHttpRoutes {
  constructor(
    private readonly controller: AuthController,
    private readonly middleware: AuthMiddleware,
  ) {}

  public register(server: TServer, rateLimits: RateLimits): void {
    this.publicRoutes(server, rateLimits);
    server.register(this.privateRoutes);
  }

  private publicRoutes(server: TServer, rateLimits: RateLimits): void {
    const { controller } = this;

    server
      .withTypeProvider<ZodTypeProvider>()
      .post(
        '/login',
        {
          ...AuthenticationSchemas.userLoginSchema,
          preHandler: rateLimits.login,
        },
        controller.login,
      );
    server
      .withTypeProvider<ZodTypeProvider>()
      .post(
        '/tokens/refresh',
        AuthenticationSchemas.userRefreshTokenSchema,
        controller.refreshToken,
      );
    server
      .withTypeProvider<ZodTypeProvider>()
      .post(
        '/codes/password-reset',
        {
          ...AuthenticationSchemas.userPasswordResetCodeSchema,
          preHandler: rateLimits.codeSend,
        },
        controller.createPasswordResetCode,
      );
    server
      .withTypeProvider<ZodTypeProvider>()
      .post(
        '/tokens/password-reset',
        {
          ...AuthenticationSchemas.userPasswordResetTokenSchema,
          preHandler: rateLimits.codeVerify,
        },
        controller.createPasswordResetToken,
      );
  }

  /** Só com o token de acesso. */
  private privateRoutes = (server: TServer) => {
    const { controller } = this;
    server.decorateRequest('auth', null);
    server.addHook('preHandler', this.middleware.defaultLogin);

    server
      .withTypeProvider<ZodTypeProvider>()
      .post('/logout', AuthenticationSchemas.logout, controller.logout);
    server
      .withTypeProvider<ZodTypeProvider>()
      .post(
        '/logout-all-devices',
        AuthenticationSchemas.logoutAllDevices,
        controller.logoutAllDevices,
      );
  };
}
