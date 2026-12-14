import { IRepositories } from '#/main/Repositories.js';
import { IServices } from '#/main/Services.js';
import { AuthModule, IAuthApi } from '#modules/auth/index.js';
import { UsersApi } from '#modules/users/index.js';
import { FakeRepositories } from '#tests/fakes/FakeRepositories.js';
import { TestServices } from './TestServices.js';

/** As APIs públicas dos módulos, montadas como no Container. */
export class TestApis {
  readonly users: UsersApi;
  readonly auth: IAuthApi;

  constructor(
    repositories: IRepositories = new FakeRepositories(),
    services: IServices = new TestServices(),
  ) {
    this.users = new UsersApi(repositories, services);
    this.auth = new AuthModule(repositories, services, this.users).api;
  }
}
