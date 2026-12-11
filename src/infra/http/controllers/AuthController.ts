import { TReply, TRequest } from '../HttpServer.js';

import { IUserRepository } from '#domain/repositories/IUserRepository.js';
import { ICodeRepository } from '#domain/repositories/ICodeRepository.js';
import { ITokenRepository } from '#domain/repositories/ITokenRepository.js';
import { Email } from '#domain/value-objects/Email.js';
import { Password } from '#domain/value-objects/Password.js';

import { UserAuthenticationUseCase } from '#app/use-cases/auth/UserAuthenticationUseCase.js';
import { UserCreateSecurityCodeUseCase } from '#app/use-cases/auth/UserCreateSecurityCodeUseCase.js';
import { UserCreatePasswordResetTokenUseCase } from '#app/use-cases/auth/UserCreatePasswordResetTokenUseCase.js';
import { UserChangePasswordUseCase } from '#app/use-cases/user/UserChangePasswordUseCase.js';
import { UserRefreshTokenUseCase } from '#app/use-cases/auth/UserRefreshTokenUseCase.js';
import { SessionTokenIssuer } from '#app/services/SessionTokenIssuer.js';

import { BcryptHasher } from '#infra/services/BcryptHasher.js';
import { JWTTokenManager } from '#infra/auth/JWTTokenManager.js';
import { RepositoryFactory } from '#infra/factories/RepositoryFactory.js';
import { TokenManagerFactory } from '#infra/factories/TokenManagerFactory.js';
import { ServiceFactory } from '#infra/factories/ServiceFactory.js';
import { VerificationCodeMail } from '#infra/emails/VerificationCodeMail.js';
import {
  TUserLoginBody,
  TUserPasswordResetCodeBody,
  TUserPasswordResetTokenBody,
} from '../schemas/zod/AuthenticationSchemas.js';
import { TUserPasswordResetBody } from '../schemas/zod/UserSchemas.js';
import { UserResource } from '../resources/UserResource.js';

import { Exception } from '#/Exception.js';
import { RefreshTokenCookie } from '../cookies/RefreshTokenCookie.js';

export class AuthController {
  private userRepository: IUserRepository;
  private codeRepository: ICodeRepository;
  private tokenRepository: ITokenRepository;
  private refreshTokenCookie: RefreshTokenCookie;
  private sessionTokenIssuer: SessionTokenIssuer;

  constructor() {
    this.userRepository = RepositoryFactory.getUserRepository();
    this.codeRepository = RepositoryFactory.getCodeRepository();
    this.tokenRepository = RepositoryFactory.getTokenRepository();
    this.refreshTokenCookie = new RefreshTokenCookie();
    this.sessionTokenIssuer = new SessionTokenIssuer(
      TokenManagerFactory.get(),
      this.tokenRepository,
    );
  }

  public me = async (request: TRequest, reply: TReply) => {
    const authUser = request.auth?.user;
    if (!authUser)
      throw new Exception({ message: 'User not found.', code: 404 });
    const user = await this.userRepository.findById(authUser.id);
    if (!user) throw new Exception({ message: 'User not found.', code: 404 });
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
    const passwordHasher = new BcryptHasher();
    const userAuthenticationUseCase = new UserAuthenticationUseCase(
      this.userRepository,
      passwordHasher,
      this.sessionTokenIssuer,
    );
    const { token, refreshToken } =
      await userAuthenticationUseCase.execute(input);
    this.refreshTokenCookie.set(reply, refreshToken.content);
    reply.send({ token: token.content });
  };

  public refreshToken = async (request: TRequest, reply: TReply) => {
    const cookiesRefreshToken = this.refreshTokenCookie.get(request);
    if (!cookiesRefreshToken)
      throw new Exception({
        code: 401,
        message: 'Refresh token is required.',
      });
    const userRefreshTokenUseCase = new UserRefreshTokenUseCase(
      this.tokenRepository,
      TokenManagerFactory.get(),
      this.sessionTokenIssuer,
    );
    const { token: newToken, refreshToken: newRefreshToken } =
      await userRefreshTokenUseCase.execute(cookiesRefreshToken);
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

    const randomCode = ServiceFactory.getRancomCode();
    const userCreatePasswordResetCodeUseCase =
      new UserCreateSecurityCodeUseCase(
        this.userRepository,
        this.codeRepository,
        randomCode,
        ServiceFactory.getCodeHasher(),
      );
    const result = await userCreatePasswordResetCodeUseCase.execute({
      email,
      type: 'password_reset',
    });

    // Mesma resposta, exista o e-mail ou não (evita enumeração de usuários).
    if (result) {
      new VerificationCodeMail().sendInBackground({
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
    const tokenManager = new JWTTokenManager();
    const userCreatePasswordResetTokenUseCase =
      new UserCreatePasswordResetTokenUseCase(
        this.userRepository,
        this.codeRepository,
        this.tokenRepository,
        tokenManager,
        ServiceFactory.getCodeHasher(),
      );
    const { token } = await userCreatePasswordResetTokenUseCase.execute(input);
    reply.send({ token });
  };

  public passwordReset = async (
    request: TRequest<{ Body: TUserPasswordResetBody }>,
    reply: TReply,
  ) => {
    const password = new Password(request.body.password);
    const passwordHasher = ServiceFactory.getPasswordHasher();
    const userChangePasswordUseCase = new UserChangePasswordUseCase(
      this.userRepository,
      this.tokenRepository,
      passwordHasher,
    );
    await userChangePasswordUseCase.execute(request.auth!.user!.id, password);
    reply.send({ success: true });
  };
}
