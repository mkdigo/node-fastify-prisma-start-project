import { ModuleName } from './ModuleName.js';

/** Conteúdo dos arquivos de um módulo novo, por caminho relativo à pasta dele. */
export class ModuleTemplates {
  // Pastas que começam vazias; o .gitkeep as mantém no git.
  private static readonly EMPTY_FOLDERS = [
    'application/use-cases',
    'application/dtos',
    'infra/http/schemas',
    'infra/http/presenters',
    'infra/persistence',
  ];

  constructor(private readonly name: ModuleName) {}

  public files(): Record<string, string> {
    const { pascal, entity } = this.name;
    const files: Record<string, string> = {
      'index.ts': this.index(),
      [`${pascal}Module.ts`]: this.module(),
      [`domain/entities/${entity}.ts`]: this.entity(),
      [`domain/repositories/I${entity}Repository.ts`]: this.repository(),
      [`infra/http/controllers/${entity}Controller.ts`]: this.controller(),
      [`infra/http/routes/${entity}Routes.ts`]: this.routes(),
    };
    for (const folder of ModuleTemplates.EMPTY_FOLDERS) {
      files[`${folder}/.gitkeep`] = '';
    }
    return files;
  }

  private index(): string {
    const { folder, pascal } = this.name;
    return `// API pública do módulo ${folder}: outros módulos importam só daqui.
export { ${pascal}Module } from './${pascal}Module.js';
`;
  }

  private module(): string {
    const { folder, pascal, entity } = this.name;
    return `import { ${entity}Controller } from '#modules/${folder}/infra/http/controllers/${entity}Controller.js';
import { ${entity}Routes } from '#modules/${folder}/infra/http/routes/${entity}Routes.js';
import type { AuthModule } from '#modules/auth/index.js';
import { IHttpRoutes } from '#shared/infra/http/IHttpRoutes.js';
import { IRepositories } from '#/main/Repositories.js';
import { IServices } from '#/main/Services.js';

/** Monta o módulo ${folder}: os casos de uso recebem daqui os repositórios e serviços. */
export class ${pascal}Module {
  readonly routes: IHttpRoutes;

  constructor(
    repositories: IRepositories,
    services: IServices,
    { middleware }: Pick<AuthModule, 'middleware'>,
  ) {
    const controller = new ${entity}Controller({});
    this.routes = new ${entity}Routes(controller, middleware);
  }
}
`;
  }

  private entity(): string {
    const { entity } = this.name;
    return `import { randomUUID } from 'crypto';

type TConstructorInput = {
  id: string;
  created_at: Date;
  updated_at: Date;
};

/** Imutável: os métodos que alteram devolvem uma instância nova. */
export class ${entity} {
  public readonly id: string;
  public readonly created_at: Date;
  public readonly updated_at: Date;

  constructor(input: TConstructorInput) {
    this.id = input.id;
    this.created_at = input.created_at;
    this.updated_at = input.updated_at;
  }

  public static create(now = new Date()): ${entity} {
    return new ${entity}({ id: randomUUID(), created_at: now, updated_at: now });
  }
}
`;
  }

  private repository(): string {
    const { folder, entity } = this.name;
    return `import { ${entity} } from '#modules/${folder}/domain/entities/${entity}.js';

export interface I${entity}Repository {
  findById(id: string): Promise<${entity} | null>;
}
`;
  }

  private controller(): string {
    const { entity } = this.name;
    return `// Casos de uso que o controller usa; o módulo os monta e entrega aqui.
type T${entity}ControllerDeps = Record<string, never>;

export class ${entity}Controller {
  constructor(private readonly deps: T${entity}ControllerDeps) {}
}
`;
  }

  private routes(): string {
    const { folder, entity } = this.name;
    return `import { TServer } from '#shared/infra/http/HttpServer.js';
import { IHttpRoutes } from '#shared/infra/http/IHttpRoutes.js';
import { RateLimits } from '#shared/infra/http/rate-limit/RateLimits.js';
import type { AuthMiddleware } from '#modules/auth/index.js';
import { ${entity}Controller } from '#modules/${folder}/infra/http/controllers/${entity}Controller.js';

export class ${entity}Routes implements IHttpRoutes {
  constructor(
    private readonly controller: ${entity}Controller,
    private readonly authMiddleware: AuthMiddleware,
  ) {}

  public register(server: TServer, rateLimits: RateLimits): void {
    server.register(this.privateRoutes);
  }

  /**
   * Só com o token de acesso. Rotas novas entram aqui; uma rota pública fica
   * fora deste grupo e com um limite do RateLimits. Conferir também quem pode
   * acessar cada recurso (ex.: UserPolicy).
   */
  private privateRoutes = (server: TServer) => {
    server.decorateRequest('auth', null);
    server.addHook('preHandler', this.authMiddleware.defaultLogin);
  };
}
`;
  }
}
