import { UserCreateUseCase } from '#modules/users/application/use-cases/UserCreateUseCase.js';
import { UserRegisterUseCase } from '#modules/users/application/use-cases/UserRegisterUseCase.js';
import { UserUpdateUseCase } from '#modules/users/application/use-cases/UserUpdateUseCase.js';
import { UserDeleteUseCase } from '#modules/users/application/use-cases/UserDeleteUseCase.js';
import { UserFindByIdUseCase } from '#modules/users/application/use-cases/UserFindByIdUseCase.js';
import { UserEmailVerifyUseCase } from '#modules/users/application/use-cases/UserEmailVerifyUseCase.js';
import { UserChangePasswordUseCase } from '#modules/users/application/use-cases/UserChangePasswordUseCase.js';
import { UserController } from '#modules/users/infra/http/controllers/UserController.js';
import { UserRoutes } from '#modules/users/infra/http/routes/UserRoutes.js';
import { AuthModule, RefreshTokenCookie } from '#modules/auth/index.js';
import { IHttpRoutes } from '#shared/infra/http/IHttpRoutes.js';
import { IRepositories } from '#/main/Repositories.js';
import { IServices } from '#/main/Services.js';

export class UsersModule {
  readonly routes: IHttpRoutes;

  constructor(
    repositories: IRepositories,
    services: IServices,
    { api: auth, middleware }: Pick<AuthModule, 'api' | 'middleware'>,
  ) {
    const { user } = repositories;
    const { passwordHasher } = services;

    const controller = new UserController({
      auth,
      refreshTokenCookie: new RefreshTokenCookie(),
      userRegister: new UserRegisterUseCase(
        new UserCreateUseCase(user, passwordHasher),
        auth,
      ),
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
    this.routes = new UserRoutes(controller, middleware);
  }
}
