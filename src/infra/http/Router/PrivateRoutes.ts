import { ZodTypeProvider } from 'fastify-type-provider-zod';
import { TServer } from '../HttpServer.js';

import { UserController } from '../controllers/UserController.js';
import { AuthController } from '../controllers/AuthController.js';

import { AuthenticationSchemas } from '../schemas/zod/AuthenticationSchemas.js';
import { UserSchemas } from '../schemas/zod/UserSchemas.js';

export class PrivateRoutes {
  public static register = (childServer: TServer) => {
    const authController = new AuthController();
    const userController = new UserController();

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
