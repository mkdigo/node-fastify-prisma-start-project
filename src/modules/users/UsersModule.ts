import { UserCreateUseCase } from '#modules/users/application/use-cases/UserCreateUseCase.js';
import { UserUpdateUseCase } from '#modules/users/application/use-cases/UserUpdateUseCase.js';
import { UserDeleteUseCase } from '#modules/users/application/use-cases/UserDeleteUseCase.js';
import { UserEmailVerifyUseCase } from '#modules/users/application/use-cases/UserEmailVerifyUseCase.js';
import { VerificationCodeMail } from '#modules/auth/infra/mail/VerificationCodeMail.js';
import { RefreshTokenCookie } from '#modules/auth/infra/http/cookies/RefreshTokenCookie.js';
import { UserController } from '#modules/users/infra/http/controllers/UserController.js';
import { IRepositories } from '#/main/Repositories.js';
import { IServices } from '#/main/Services.js';
import { AuthModule } from '#modules/auth/AuthModule.js';

export class UsersModule {
  readonly controller: UserController;

  constructor(
    repositories: IRepositories,
    services: IServices,
    auth: Pick<AuthModule, 'sessionTokenIssuer' | 'userCreateSecurityCode'>,
  ) {
    const { user, code } = repositories;
    const { passwordHasher, codeHasher, mail } = services;

    this.controller = new UserController({
      refreshTokenCookie: new RefreshTokenCookie(),
      verificationCodeMail: new VerificationCodeMail(mail),
      userCreateSecurityCode: auth.userCreateSecurityCode,
      userCreate: new UserCreateUseCase(user, passwordHasher),
      userUpdate: new UserUpdateUseCase(user),
      userDelete: new UserDeleteUseCase(user),
      userEmailVerify: new UserEmailVerifyUseCase(
        user,
        code,
        auth.sessionTokenIssuer,
        codeHasher,
      ),
    });
  }
}
