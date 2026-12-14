import { UserCreateUseCase } from '#modules/users/application/use-cases/UserCreateUseCase.js';
import { UserUpdateUseCase } from '#modules/users/application/use-cases/UserUpdateUseCase.js';
import { UserDeleteUseCase } from '#modules/users/application/use-cases/UserDeleteUseCase.js';
import { UserFindByIdUseCase } from '#modules/users/application/use-cases/UserFindByIdUseCase.js';
import { UserEmailVerifyUseCase } from '#modules/users/application/use-cases/UserEmailVerifyUseCase.js';
import { UserChangePasswordUseCase } from '#modules/users/application/use-cases/UserChangePasswordUseCase.js';
import { UserController } from '#modules/users/infra/http/controllers/UserController.js';
import { IAuthApi, RefreshTokenCookie } from '#modules/auth/index.js';
import { IRepositories } from '#/main/Repositories.js';
import { IServices } from '#/main/Services.js';

export class UsersModule {
  readonly controller: UserController;

  constructor(repositories: IRepositories, services: IServices, auth: IAuthApi) {
    const { user } = repositories;
    const { passwordHasher } = services;

    this.controller = new UserController({
      auth,
      refreshTokenCookie: new RefreshTokenCookie(),
      userCreate: new UserCreateUseCase(user, passwordHasher),
      userUpdate: new UserUpdateUseCase(user),
      userDelete: new UserDeleteUseCase(user),
      userFindById: new UserFindByIdUseCase(user),
      userEmailVerify: new UserEmailVerifyUseCase(user, auth),
      userChangePassword: new UserChangePasswordUseCase(
        user,
        auth,
        passwordHasher,
      ),
    });
  }
}
