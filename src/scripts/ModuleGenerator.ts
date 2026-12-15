import fs from 'fs';
import path from 'path';
import { ModuleName } from './ModuleName.js';
import { ModuleTemplates } from './ModuleTemplates.js';

/**
 * Cria a pasta de um módulo novo e o registra no Container.
 * Nunca sobrescreve: se o módulo existir ou o Container não tiver o formato
 * esperado, nada é gravado.
 */
export class ModuleGenerator {
  private static readonly MODULE_IMPORT =
    /^import .* from '#modules\/[^']+\/index\.js';$/gm;
  private static readonly MODULE_INSTANCE =
    /^ +const \w+ = new \w+Module\(.*\);$/gm;
  private static readonly HTTP = /this\.http = \[([^\]]*)\];/;

  constructor(private readonly root = process.cwd()) {}

  /** Devolve os arquivos criados, relativos à raiz. */
  public generate(name: ModuleName): string[] {
    const moduleDir = path.join(this.root, 'src', 'modules', name.folder);
    if (fs.existsSync(moduleDir)) {
      throw new Error(`O módulo "${name.folder}" já existe.`);
    }

    const containerFile = path.join(this.root, 'src', 'main', 'Container.ts');
    const container = this.register(
      fs.readFileSync(containerFile, 'utf-8'),
      name,
    );

    const created: string[] = [];
    for (const [file, content] of Object.entries(
      new ModuleTemplates(name).files(),
    )) {
      const target = path.join(moduleDir, file);
      fs.mkdirSync(path.dirname(target), { recursive: true });
      fs.writeFileSync(target, content, { flag: 'wx' });
      created.push(path.relative(this.root, target).split(path.sep).join('/'));
    }
    fs.writeFileSync(containerFile, container);
    return created;
  }

  /** Acrescenta o import, a instância e as rotas do módulo no Container. */
  private register(source: string, name: ModuleName): string {
    const { folder, pascal, camel } = name;
    const lastImport = this.lastMatch(source, ModuleGenerator.MODULE_IMPORT);
    const lastInstance = this.lastMatch(
      source,
      ModuleGenerator.MODULE_INSTANCE,
    );
    if (!lastImport || !lastInstance || !ModuleGenerator.HTTP.test(source)) {
      throw new Error(
        'O src/main/Container.ts não tem o formato esperado. Nada foi criado.',
      );
    }

    const importLine = `import { ${pascal}Module } from '#modules/${folder}/index.js';`;
    const instanceLine = `    const ${camel} = new ${pascal}Module(repositories, services, auth);`;
    // De trás para frente: as posições anteriores continuam válidas.
    let result = source.replace(
      ModuleGenerator.HTTP,
      (_, list: string) => `this.http = [${list}, ${camel}.routes];`,
    );
    result = this.insertAfter(result, lastInstance, instanceLine);
    return this.insertAfter(result, lastImport, importLine);
  }

  private lastMatch(source: string, pattern: RegExp): RegExpExecArray | null {
    return [...source.matchAll(pattern)].at(-1) ?? null;
  }

  private insertAfter(
    source: string,
    match: RegExpExecArray,
    line: string,
  ): string {
    const end = match.index + match[0].length;
    return `${source.slice(0, end)}\n${line}${source.slice(end)}`;
  }
}
