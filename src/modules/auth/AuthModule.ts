import { SessionTokenIssuer } from '#modules/auth/application/services/SessionTokenIssuer.js';
import { SecurityCodeSender } from '#modules/auth/application/services/SecurityCodeSender.js';
import { SecurityCodeVerifier } from '#modules/auth/application/services/SecurityCodeVerifier.js';
import { UserAuthenticationUseCase } from '#modules/auth/application/use-cases/UserAuthenticationUseCase.js';
import { UserRefreshTokenUseCase } from '#modules/auth/application/use-cases/UserRefreshTokenUseCase.js';
import { UserCreateSecurityCodeUseCase } from '#modules/auth/application/use-cases/UserCreateSecurityCodeUseCase.js';
import { UserCreatePasswordResetTokenUseCase } from '#modules/auth/application/use-cases/UserCreatePasswordResetTokenUseCase.js';
import { VerificationCodeMail } from '#modules/auth/infra/mail/VerificationCodeMail.js';
import { RefreshTokenCookie } from '#modules/auth/infra/http/cookies/RefreshTokenCookie.js';
import { AuthMiddleware } from '#modules/auth/infra/http/middlewares/AuthMiddleware.js';
import { AuthController } from '#modules/auth/infra/http/controllers/AuthController.js';
import { AuthApi, IAuthApi } from '#modules/auth/AuthApi.js';
import type { IUsersApi } from '#modules/users/index.js';
import { IRepositories } from '#/main/Repositories.js';
import { IServices } from '#/main/Services.js';

export class AuthModule {
  readonly controller: AuthController;
  readonly middleware: AuthMiddleware;
  /** Usada pelos outros módulos. */
  readonly api: IAuthApi;

  constructor(
    repositories: IRepositories,
    services: IServices,
    users: IUsersApi,
  ) {
    const { code, token } = repositories;
    const { codeHasher, randomCode, tokenManager, mail } = services;

    const sessionTokenIssuer = new SessionTokenIssuer(tokenManager, token);
    const securityCodeVerifier = new SecurityCodeVerifier(code, codeHasher);
    const securityCodeSender = new SecurityCodeSender(
      new UserCreateSecurityCodeUseCase(users, code, randomCode, codeHasher),
      new VerificationCodeMail(mail),
    );

    this.api = new AuthApi({
      sessionTokenIssuer,
      tokenRepository: token,
      securityCodeSender,
      securityCodeVerifier,
    });

    this.controller = new AuthController({
      tokenRepository: token,
      refreshTokenCookie: new RefreshTokenCookie(),
      securityCodeSender,
      userAuthentication: new UserAuthenticationUseCase(
        users,
        sessionTokenIssuer,
      ),
      userRefreshToken: new UserRefreshTokenUseCase(
        token,
        tokenManager,
        sessionTokenIssuer,
      ),
      userCreatePasswordResetToken: new UserCreatePasswordResetTokenUseCase(
        users,
        securityCodeVerifier,
        token,
        tokenManager,
      ),
    });

    // O mesmo repositório de tokens dos casos de uso: uma sessão revogada
    // é recusada nas rotas.
    this.middleware = new AuthMiddleware(token, tokenManager);
  }
}
