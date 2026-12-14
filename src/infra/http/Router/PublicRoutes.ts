import { ZodTypeProvider } from 'fastify-type-provider-zod';
import { TServer } from '#shared/infra/http/HttpServer.js';

import type { TRouterDeps } from './Router.js';

import { UserSchemas } from '#modules/users/infra/http/schemas/UserSchemas.js';
import { AuthenticationSchemas } from '#modules/auth/infra/http/schemas/AuthenticationSchemas.js';
import { RateLimits } from '#shared/infra/http/rate-limit/RateLimits.js';

export class PublicRoutes {
  constructor(
    private readonly deps: Pick<TRouterDeps, 'authController' | 'userController'>,
  ) {}

  public register = (childServer: TServer) => {
    const { authController, userController } = this.deps;
    const rateLimits = new RateLimits(childServer);

    childServer
      .withTypeProvider<ZodTypeProvider>()
      .post(
        '/users',
        { ...UserSchemas.create, preHandler: rateLimits.register },
        userController.create,
      );
    childServer
      .withTypeProvider<ZodTypeProvider>()
      .post(
        '/login',
        {
          ...AuthenticationSchemas.userLoginSchema,
          preHandler: rateLimits.login,
        },
        authController.login,
      );
    childServer
      .withTypeProvider<ZodTypeProvider>()
      .post(
        '/tokens/refresh',
        AuthenticationSchemas.userRefreshTokenSchema,
        authController.refreshToken,
      );
    childServer
      .withTypeProvider<ZodTypeProvider>()
      .post(
        '/codes/email-verify',
        { ...UserSchemas.emailVerifySendCode, preHandler: rateLimits.codeSend },
        userController.emailVerifySendCode,
      );
    childServer
      .withTypeProvider<ZodTypeProvider>()
      .post(
        '/users/email-verify',
        { ...UserSchemas.emailVerify, preHandler: rateLimits.codeVerify },
        userController.emailVerify,
      );
    childServer
      .withTypeProvider<ZodTypeProvider>()
      .post(
        '/codes/password-reset',
        {
          ...AuthenticationSchemas.userPasswordResetCodeSchema,
          preHandler: rateLimits.codeSend,
        },
        authController.createPasswordResetCode,
      );
    childServer
      .withTypeProvider<ZodTypeProvider>()
      .post(
        '/tokens/password-reset',
        {
          ...AuthenticationSchemas.userPasswordResetTokenSchema,
          preHandler: rateLimits.codeVerify,
        },
        authController.createPasswordResetToken,
      );
  };
}
