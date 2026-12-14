import { ZodTypeProvider } from 'fastify-type-provider-zod';
import { TServer } from '#shared/infra/http/HttpServer.js';

import { PublicRoutes } from './PublicRoutes.js';
import { PrivateRoutes } from './PrivateRoutes.js';
import { AuthMiddleware } from '#modules/auth/infra/http/middlewares/AuthMiddleware.js';
import { AuthController } from '#modules/auth/infra/http/controllers/AuthController.js';
import { UserController } from '#modules/users/infra/http/controllers/UserController.js';
import { UserSchemas } from '#modules/users/infra/http/schemas/UserSchemas.js';

export type TRouterDeps = {
  authController: AuthController;
  userController: UserController;
  authMiddleware: AuthMiddleware;
};

export class Router {
  constructor(private readonly deps: TRouterDeps) {}

  public routes = (childServer: TServer) => {
    childServer.register(new PublicRoutes(this.deps).register);
    childServer.register(this.passwordResetRoute);
    childServer.register(this.privateRoutes);
  };

  private privateRoutes = (childServer: TServer) => {
    childServer.decorateRequest('auth', null);
    childServer.addHook('preHandler', this.deps.authMiddleware.defaultLogin);
    childServer.register(new PrivateRoutes(this.deps).register);
  };

  private passwordResetRoute = (childServer: TServer) => {
    childServer.decorateRequest('auth', null);
    childServer.addHook('preHandler', this.deps.authMiddleware.passwordReset);

    const { userController } = this.deps;
    childServer
      .withTypeProvider<ZodTypeProvider>()
      .post(
        '/users/password-reset',
        UserSchemas.passwordReset,
        userController.passwordReset,
      );
  };
}
