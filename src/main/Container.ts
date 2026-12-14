import { IHttpRoutes } from '#shared/infra/http/IHttpRoutes.js';
import { ILogger } from '#shared/application/ports/ILogger.js';
import { IRepositories } from './Repositories.js';
import { IServices } from './Services.js';
import { AuthModule } from '#modules/auth/index.js';
import { UsersApi, UsersModule } from '#modules/users/index.js';

/**
 * Composition root: monta a aplicação uma vez, e todas as partes recebem as
 * mesmas instâncias. Só o main.ts e os testes criam o Container.
 * Uma funcionalidade nova entra como um módulo em src/modules.
 */
export class Container {
  readonly http: IHttpRoutes[];
  readonly dataCleaner: AuthModule['dataCleaner'];
  readonly logger: ILogger;

  constructor(repositories: IRepositories, services: IServices) {
    // Os módulos conversam só pelas APIs públicas. A do users não depende de
    // outro módulo, por isso vem primeiro; o auth a usa e expõe a sua.
    const usersApi = new UsersApi(repositories, services);
    const auth = new AuthModule(repositories, services, usersApi);
    const users = new UsersModule(repositories, services, auth);

    this.http = [auth.routes, users.routes];
    this.dataCleaner = auth.dataCleaner;
    this.logger = services.logger;
  }
}
