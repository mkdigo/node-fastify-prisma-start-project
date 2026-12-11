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

import { BcryptHasher } from '#infra/services/BcryptHasher.js';
import { JWTTokenManager } from '#infra/auth/JWTTokenManager.js';
import { RepositoryFactory } from '#infra/factories/RepositoryFactory.js';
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

  constructor() {
    this.userRepository = RepositoryFactory.getUserRepository();
    this.codeRepository = RepositoryFactory.getCodeRepository();
    this.tokenRepository = RepositoryFactory.getTokenRepository();
    this.refreshTokenCookie = new RefreshTokenCookie();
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
    const tokenManager = new JWTTokenManager();
    const userAuthenticationUseCase = new UserAuthenticationUseCase(
      this.userRepository,
      this.tokenRepository,
      passwordHasher,
      tokenManager,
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
    const tokenManager = new JWTTokenManager();
    const userRefreshTokenUseCase = new UserRefreshTokenUseCase(
      this.userRepository,
      this.tokenRepository,
      tokenManager,
    );
    const { token: newToken, refreshToken: newRefreshToken } =
      await userRefreshTokenUseCase.execute(cookiesRefreshToken);
    this.refreshTokenCookie.set(reply, newRefreshToken.content);
    reply.send({ token: newToken.content });
  };

  public logout = async (request: TRequest, reply: TReply) => {
    const authUserId = request.auth!.user.id;
    const cookiesRefreshToken = this.refreshTokenCookie.get(request);
    if (cookiesRefreshToken) {
      try {
        const tokenManager = new JWTTokenManager();
        const decoded = tokenManager.verify(cookiesRefreshToken);
        // Só revoga o refresh token se ele pertencer ao usuário autenticado.
        if (decoded.userId === authUserId)
          await this.tokenRepository.consume(decoded.id);
      } catch {
        // Refresh token inválido/expirado: nada a revogar.
      }
    }
    await this.tokenRepository.ban(request.auth!.tokenId);
    this.refreshTokenCookie.clear(reply);
    reply.send({ success: true });
  };

  public logoutAllDevices = async (request: TRequest, reply: TReply) => {
    await this.tokenRepository.banAll(request.auth!.user.id);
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
      );
    const { code, user } = await userCreatePasswordResetCodeUseCase.execute({
      email,
      type: 'password_reset',
    });
    const mailService = new VerificationCodeMail();
    await mailService.send({
      email: user.email,
      code: code.code,
      subject: 'Alteração de senha',
    });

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
