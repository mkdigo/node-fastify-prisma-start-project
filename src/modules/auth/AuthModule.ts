import { SessionTokenIssuer } from '#modules/auth/application/services/SessionTokenIssuer.js';
import { UserAuthenticationUseCase } from '#modules/auth/application/use-cases/UserAuthenticationUseCase.js';
import { UserRefreshTokenUseCase } from '#modules/auth/application/use-cases/UserRefreshTokenUseCase.js';
import { UserCreateSecurityCodeUseCase } from '#modules/auth/application/use-cases/UserCreateSecurityCodeUseCase.js';
import { UserCreatePasswordResetTokenUseCase } from '#modules/auth/application/use-cases/UserCreatePasswordResetTokenUseCase.js';
import { UserChangePasswordUseCase } from '#modules/users/application/use-cases/UserChangePasswordUseCase.js';
import { VerificationCodeMail } from '#modules/auth/infra/mail/VerificationCodeMail.js';
import { RefreshTokenCookie } from '#modules/auth/infra/http/cookies/RefreshTokenCookie.js';
import { AuthMiddleware } from '#modules/auth/infra/http/middlewares/AuthMiddleware.js';
import { AuthController } from '#modules/auth/infra/http/controllers/AuthController.js';
import { IRepositories } from '#/main/Repositories.js';
import { IServices } from '#/main/Services.js';

export class AuthModule {
  readonly controller: AuthController;
  readonly middleware: AuthMiddleware;
  // Usados também por outros módulos.
  readonly sessionTokenIssuer: SessionTokenIssuer;
  readonly userCreateSecurityCode: UserCreateSecurityCodeUseCase;

  constructor(repositories: IRepositories, services: IServices) {
    const { user, code, token } = repositories;
    const { passwordHasher, codeHasher, randomCode, tokenManager, mail } = services;

    this.sessionTokenIssuer = new SessionTokenIssuer(tokenManager, token);
    this.userCreateSecurityCode = new UserCreateSecurityCodeUseCase(
      user,
      code,
      randomCode,
      codeHasher,
    );

    this.controller = new AuthController({
      userRepository: user,
      tokenRepository: token,
      refreshTokenCookie: new RefreshTokenCookie(),
      verificationCodeMail: new VerificationCodeMail(mail),
      userCreateSecurityCode: this.userCreateSecurityCode,
      userAuthentication: new UserAuthenticationUseCase(
        user,
        passwordHasher,
        this.sessionTokenIssuer,
      ),
      userRefreshToken: new UserRefreshTokenUseCase(
        token,
        tokenManager,
        this.sessionTokenIssuer,
      ),
      userCreatePasswordResetToken: new UserCreatePasswordResetTokenUseCase(
        user,
        code,
        token,
        tokenManager,
        codeHasher,
      ),
      userChangePassword: new UserChangePasswordUseCase(
        user,
        token,
        passwordHasher,
      ),
    });

    // O mesmo repositório de tokens dos casos de uso: uma sessão revogada
    // é recusada nas rotas.
    this.middleware = new AuthMiddleware(token, tokenManager);
  }
}
