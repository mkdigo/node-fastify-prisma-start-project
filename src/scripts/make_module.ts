import { ModuleName } from './ModuleName.js';
import { ModuleGenerator } from './ModuleGenerator.js';

// Uso: npm run make:module -- <módulo> [Entidade]
const [folder, entity] = process.argv.slice(2);

try {
  if (!folder) throw new Error('Uso: npm run make:module -- <módulo> [Entidade]');
  const name = new ModuleName(folder, entity);
  const created = new ModuleGenerator().generate(name);

  console.info('\x1b[32m%s\x1b[0m', `Módulo ${name.folder} criado:`);
  for (const file of created) console.info(`  ${file}`);
  console.info(`  src/main/Container.ts (registrado)

Próximos passos:
  1. Model no schema.prisma e npm run migrate:dev.
  2. ${name.entity}RepositoryPrisma e ${name.entity}Mapper em infra/persistence; registrar no src/main/Repositories.ts.
  3. Casos de uso, schemas e rotas (dentro do grupo privado, a não ser que a rota tenha que ser pública).`);
} catch (erro: any) {
  console.error('❌', erro.message);
  process.exitCode = 1;
}
