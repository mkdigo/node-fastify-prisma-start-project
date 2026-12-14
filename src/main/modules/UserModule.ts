import { UserCreateUseCase } from '#app/use-cases/user/UserCreateUseCase.js';
import { UserUpdateUseCase } from '#app/use-cases/user/UserUpdateUseCase.js';
import { UserDeleteUseCase } from '#app/use-cases/user/UserDeleteUseCase.js';
import { UserEmailVerifyUseCase } from '#app/use-cases/user/UserEmailVerifyUseCase.js';
import { VerificationCodeMail } from '#infra/emails/VerificationCodeMail.js';
import { RefreshTokenCookie } from '#infra/http/cookies/RefreshTokenCookie.js';
import { UserController } from '#infra/http/controllers/UserController.js';
import { IRepositories } from '../Repositories.js';
import { IServices } from '../Services.js';
import { AuthModule } from './AuthModule.js';

export class UserModule {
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
