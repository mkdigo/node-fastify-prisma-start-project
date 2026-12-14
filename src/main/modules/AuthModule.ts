import { SessionTokenIssuer } from '#app/services/SessionTokenIssuer.js';
import { UserAuthenticationUseCase } from '#app/use-cases/auth/UserAuthenticationUseCase.js';
import { UserRefreshTokenUseCase } from '#app/use-cases/auth/UserRefreshTokenUseCase.js';
import { UserCreateSecurityCodeUseCase } from '#app/use-cases/auth/UserCreateSecurityCodeUseCase.js';
import { UserCreatePasswordResetTokenUseCase } from '#app/use-cases/auth/UserCreatePasswordResetTokenUseCase.js';
import { UserChangePasswordUseCase } from '#modules/users/application/use-cases/UserChangePasswordUseCase.js';
import { VerificationCodeMail } from '#infra/emails/VerificationCodeMail.js';
import { RefreshTokenCookie } from '#infra/http/cookies/RefreshTokenCookie.js';
import { AuthMiddleware } from '#infra/http/middlewares/AuthMiddleware.js';
import { AuthController } from '#infra/http/controllers/AuthController.js';
import { IRepositories } from '../Repositories.js';
import { IServices } from '../Services.js';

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
