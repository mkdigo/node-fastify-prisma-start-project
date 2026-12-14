import { ExpiredDataCleaner } from '#modules/auth/infra/jobs/ExpiredDataCleaner.js';
import { TRouterDeps } from '#infra/http/Router/Router.js';
import { IRepositories } from './Repositories.js';
import { IServices } from './Services.js';
import { AuthModule } from '#modules/auth/AuthModule.js';
import { UsersModule } from '#modules/users/UsersModule.js';

/**
 * Composition root: monta a aplicação uma vez, e todas as partes recebem as
 * mesmas instâncias. Só o main.ts e os testes criam o Container.
 * Uma funcionalidade nova entra como um módulo em src/modules.
 */
export class Container {
  readonly http: TRouterDeps;
  readonly dataCleaner: ExpiredDataCleaner;

  constructor(repositories: IRepositories, services: IServices) {
    const auth = new AuthModule(repositories, services);
    const users = new UsersModule(repositories, services, auth);

    this.http = {
      authController: auth.controller,
      userController: users.controller,
      authMiddleware: auth.middleware,
    };
    this.dataCleaner = new ExpiredDataCleaner([
      { name: 'tokens', repository: repositories.token },
      { name: 'codes', repository: repositories.code },
    ]);
  }
}
