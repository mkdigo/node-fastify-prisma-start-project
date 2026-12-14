import { TReply, TRequest } from '#shared/infra/http/HttpServer.js';

import { IUserRepository } from '#modules/users/domain/repositories/IUserRepository.js';
import { ITokenRepository } from '#modules/auth/domain/repositories/ITokenRepository.js';
import { Email } from '#shared/domain/value-objects/Email.js';
import { Password } from '#modules/users/domain/value-objects/Password.js';
import { AuthenticationError, NotFoundError } from '#shared/domain/errors/AppError.js';

import { UserAuthenticationUseCase } from '#modules/auth/application/use-cases/UserAuthenticationUseCase.js';
import { UserCreateSecurityCodeUseCase } from '#modules/auth/application/use-cases/UserCreateSecurityCodeUseCase.js';
import { UserCreatePasswordResetTokenUseCase } from '#modules/auth/application/use-cases/UserCreatePasswordResetTokenUseCase.js';
import { UserChangePasswordUseCase } from '#modules/users/application/use-cases/UserChangePasswordUseCase.js';
import { UserRefreshTokenUseCase } from '#modules/auth/application/use-cases/UserRefreshTokenUseCase.js';

import { VerificationCodeMail } from '#modules/auth/infra/mail/VerificationCodeMail.js';
import {
  TUserLoginBody,
  TUserPasswordResetCodeBody,
  TUserPasswordResetTokenBody,
} from '#modules/auth/infra/http/schemas/AuthenticationSchemas.js';
import { TUserPasswordResetBody } from '#modules/users/infra/http/schemas/UserSchemas.js';
import { UserResource } from '#modules/users/infra/http/presenters/UserResource.js';

import { RefreshTokenCookie } from '#modules/auth/infra/http/cookies/RefreshTokenCookie.js';

type TAuthControllerDeps = {
  userRepository: IUserRepository;
  tokenRepository: ITokenRepository;
  refreshTokenCookie: RefreshTokenCookie;
  verificationCodeMail: VerificationCodeMail;
  userAuthentication: UserAuthenticationUseCase;
  userRefreshToken: UserRefreshTokenUseCase;
  userCreateSecurityCode: UserCreateSecurityCodeUseCase;
  userCreatePasswordResetToken: UserCreatePasswordResetTokenUseCase;
  userChangePassword: UserChangePasswordUseCase;
};

export class AuthController {
  private userRepository: IUserRepository;
  private tokenRepository: ITokenRepository;
  private refreshTokenCookie: RefreshTokenCookie;

  constructor(private readonly deps: TAuthControllerDeps) {
    this.userRepository = deps.userRepository;
    this.tokenRepository = deps.tokenRepository;
    this.refreshTokenCookie = deps.refreshTokenCookie;
  }

  public me = async (request: TRequest, reply: TReply) => {
    const authUser = request.auth?.user;
    if (!authUser) throw new NotFoundError('User not found.');
    const user = await this.userRepository.findById(authUser.id);
    if (!user) throw new NotFoundError('User not found.');
    const userResource = new UserResource();
    reply.send({
      user: userResource.single(user),
    });
  };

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
    // Revoga o access e o refresh token da sessão atual.
    await this.tokenRepository.banSession(request.auth!.sessionId);
    this.refreshTokenCookie.clear(reply);
    reply.send({ success: true });
  };

  public logoutAllDevices = async (request: TRequest, reply: TReply) => {
    await this.tokenRepository.banAll(request.auth!.user.id);
    this.refreshTokenCookie.clear(reply);
    reply.send({ success: true });
  };

  public createPasswordResetCode = async (
    request: TRequest<{ Body: TUserPasswordResetCodeBody }>,
    reply: TReply,
  ) => {
    const email = new Email(request.body.email);
    const result = await this.deps.userCreateSecurityCode.execute({
      email,
      type: 'password_reset',
    });

    // Mesma resposta, exista o e-mail ou não (evita enumeração de usuários).
    if (result) {
      this.deps.verificationCodeMail.sendInBackground({
        email: result.user.email,
        code: result.code,
        subject: 'Alteração de senha',
      });
    }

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

  public passwordReset = async (
    request: TRequest<{ Body: TUserPasswordResetBody }>,
    reply: TReply,
  ) => {
    const password = new Password(request.body.password);
    await this.deps.userChangePassword.execute(request.auth!.user!.id, password);
    reply.send({ success: true });
  };
}
