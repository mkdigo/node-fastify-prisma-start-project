import { TReply, TRequest } from '#shared/infra/http/HttpServer.js';
import { RequestAuth } from '#shared/infra/http/RequestAuth.js';

import { Email } from '#shared/domain/value-objects/Email.js';
import { AuthenticationError } from '#shared/domain/errors/AppError.js';

import { UserAuthenticationUseCase } from '#modules/auth/application/use-cases/UserAuthenticationUseCase.js';
import { UserCreatePasswordResetTokenUseCase } from '#modules/auth/application/use-cases/UserCreatePasswordResetTokenUseCase.js';
import { UserRefreshTokenUseCase } from '#modules/auth/application/use-cases/UserRefreshTokenUseCase.js';
import { UserLogoutUseCase } from '#modules/auth/application/use-cases/UserLogoutUseCase.js';
import { UserLogoutAllDevicesUseCase } from '#modules/auth/application/use-cases/UserLogoutAllDevicesUseCase.js';

import { SecurityCodeSender } from '#modules/auth/application/services/SecurityCodeSender.js';
import {
  TUserLoginBody,
  TUserPasswordResetCodeBody,
  TUserPasswordResetTokenBody,
} from '#modules/auth/infra/http/schemas/AuthenticationSchemas.js';

import { RefreshTokenCookie } from '#modules/auth/infra/http/cookies/RefreshTokenCookie.js';

type TAuthControllerDeps = {
  refreshTokenCookie: RefreshTokenCookie;
  securityCodeSender: SecurityCodeSender;
  userAuthentication: UserAuthenticationUseCase;
  userRefreshToken: UserRefreshTokenUseCase;
  userCreatePasswordResetToken: UserCreatePasswordResetTokenUseCase;
  userLogout: UserLogoutUseCase;
  userLogoutAllDevices: UserLogoutAllDevicesUseCase;
};

export class AuthController {
  private refreshTokenCookie: RefreshTokenCookie;

  constructor(private readonly deps: TAuthControllerDeps) {
    this.refreshTokenCookie = deps.refreshTokenCookie;
  }

  public login = async (
    request: TRequest<{ Body: TUserLoginBody }>,
    reply: TReply,
  ) => {
    const input = request.body;
    const { token, refreshToken } =
      await this.deps.userAuthentication.execute(input);
    this.refreshTokenCookie.set(reply, refreshToken.content);
    reply.send({ token: token.content });
  };

  public refreshToken = async (request: TRequest, reply: TReply) => {
    const cookiesRefreshToken = this.refreshTokenCookie.get(request);
    if (!cookiesRefreshToken)
      throw new AuthenticationError('Refresh token is required.');
    const { token: newToken, refreshToken: newRefreshToken } =
      await this.deps.userRefreshToken.execute(cookiesRefreshToken);
    this.refreshTokenCookie.set(reply, newRefreshToken.content);
    reply.send({ token: newToken.content });
  };

  public logout = async (request: TRequest, reply: TReply) => {
    await this.deps.userLogout.execute(RequestAuth.require(request).sessionId);
    this.refreshTokenCookie.clear(reply);
    reply.send({ success: true });
  };

  public logoutAllDevices = async (request: TRequest, reply: TReply) => {
    await this.deps.userLogoutAllDevices.execute(RequestAuth.require(request).user.id);
    this.refreshTokenCookie.clear(reply);
    reply.send({ success: true });
  };

  public createPasswordResetCode = async (
    request: TRequest<{ Body: TUserPasswordResetCodeBody }>,
    reply: TReply,
  ) => {
    const email = new Email(request.body.email);
    // Mesma resposta, exista o e-mail ou não (evita enumeração de usuários).
    await this.deps.securityCodeSender.sendInBackground(email, 'password_reset');

    reply.send({ success: true });
  };

  public createPasswordResetToken = async (
    request: TRequest<{ Body: TUserPasswordResetTokenBody }>,
    reply: TReply,
  ) => {
    const input = {
      email: new Email(request.body.email),
      code: request.body.code,
    };
    const { token } = await this.deps.userCreatePasswordResetToken.execute(input);
    reply.send({ token });
  };
}
