import { ZodTypeProvider } from 'fastify-type-provider-zod';
import { TServer } from '#shared/infra/http/HttpServer.js';

import type { TRouterDeps } from './Router.js';

import { AuthenticationSchemas } from '#modules/auth/infra/http/schemas/AuthenticationSchemas.js';
import { UserSchemas } from '#modules/users/infra/http/schemas/UserSchemas.js';

export class PrivateRoutes {
  constructor(
    private readonly deps: Pick<TRouterDeps, 'authController' | 'userController'>,
  ) {}

  public register = (childServer: TServer) => {
    const { authController, userController } = this.deps;

    childServer
      .withTypeProvider<ZodTypeProvider>()
      .get('/me', AuthenticationSchemas.me, authController.me);
    childServer
      .withTypeProvider<ZodTypeProvider>()
      .post('/logout', AuthenticationSchemas.logout, authController.logout);
    childServer
      .withTypeProvider<ZodTypeProvider>()
      .post(
        '/logout-all-devices',
        AuthenticationSchemas.logoutAllDevices,
        authController.logoutAllDevices,
      );
    childServer
      .withTypeProvider<ZodTypeProvider>()
      .put('/users/:userId', UserSchemas.update, userController.update);
    childServer
      .withTypeProvider<ZodTypeProvider>()
      .delete('/users/:userId', UserSchemas.delete, userController.delete);
  };
}
