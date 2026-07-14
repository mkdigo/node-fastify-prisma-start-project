import { ZodTypeProvider } from 'fastify-type-provider-zod';
import { TServer } from '../HttpServer.js';

import { PublicRoutes } from './PublicRoutes.js';
import { PrivateRoutes } from './PrivateRoutes.js';
import { AuthMiddleware } from '../middlewares/AuthMiddleware.js';
import { AuthController } from '../controllers/AuthController.js';
import { UserSchemas } from '../schemas/zod/UserSchemas.js';

export class Router {
  constructor() {}

  public routes = (childServer: TServer) => {
    childServer.register(PublicRoutes.register);
    childServer.register(this.passwordResetRoute);
    childServer.register(this.privateRoutes);
  };

  private privateRoutes = (childServer: TServer) => {
    childServer.decorateRequest('auth', null);
    const authMiddleware = new AuthMiddleware();
    childServer.addHook('preHandler', authMiddleware.defaultLogin);
    childServer.register(PrivateRoutes.register);
  };

  private passwordResetRoute = (childServer: TServer) => {
    childServer.decorateRequest('auth', null);
    const authMiddleware = new AuthMiddleware();
    childServer.addHook('preHandler', authMiddleware.passwordReset);

    const authController = new AuthController();
    childServer
      .withTypeProvider<ZodTypeProvider>()
      .post(
        '/users/password-reset',
        UserSchemas.passwordReset,
        authController.passwordReset,
      );
  };
}
