import fs from 'node:fs';
import path from 'node:path';
import JSON5 from 'json5';

export type TLayer = 'domain' | 'application' | 'infra';

export type TSourceImport = {
  file: string;
  specifier: string;
  /** Arquivo de destino, relativo à raiz; null para pacotes externos. */
  target: string | null;
};

/** Lê os imports dos arquivos .ts de src/, resolvendo os aliases do tsconfig. */
export class SourceImports {
  private static readonly LAYERS: readonly TLayer[] = [
    'domain',
    'application',
    'infra',
  ];

  private readonly aliases: [prefix: string, dir: string][];

  constructor(private readonly root = process.cwd()) {
    const tsconfig = JSON5.parse(
      fs.readFileSync(path.join(root, 'tsconfig.json'), 'utf8'),
    );
    const paths: Record<string, string[]> = tsconfig.compilerOptions.paths;
    this.aliases = Object.entries(paths)
      .map(([key, [dir]]): [string, string] => [
        key.replace(/\*$/, ''),
        path.normalize(dir.replace(/\*$/, '')),
      ])
      // O prefixo mais longo primeiro: '#modules/' antes de '#/'.
      .sort(([a], [b]) => b.length - a.length);
  }

  /** Arquivos de produção: sem specs, sem o client gerado do Prisma. */
  public files(): string[] {
    return fs
      .globSync('src/**/*.ts', { cwd: this.root })
      .map((file) => path.normalize(file))
      .filter((file) => !file.endsWith('.spec.ts'))
      .filter((file) => !file.split(path.sep).includes('generated'));
  }

  public importsOf(file: string): TSourceImport[] {
    const source = fs.readFileSync(path.join(this.root, file), 'utf8');
    const pattern = /(?:from|import)\s*\(?\s*['"]([^'"]+)['"]/g;
    return [...source.matchAll(pattern)].map(([, specifier]) => ({
      file,
      specifier,
      target: this.resolve(specifier, file),
    }));
  }

  /** Camada pela pasta: src/shared/<camada> ou src/modules/<módulo>/<camada>. */
  public static layerOf(file: string): TLayer | null {
    const parts = path.normalize(file).split(path.sep);
    if (parts[0] !== 'src') return null;
    const index = parts[1] === 'shared' ? 2 : parts[1] === 'modules' ? 3 : -1;
    if (index < 0) return null;
    const layer = parts[index] as TLayer;
    return SourceImports.LAYERS.includes(layer) ? layer : null;
  }

  /** Nome do módulo, para arquivos em src/modules/<módulo>/. */
  public static moduleOf(file: string): string | null {
    const parts = path.normalize(file).split(path.sep);
    return parts[0] === 'src' && parts[1] === 'modules' ? parts[2] : null;
  }

  private resolve(specifier: string, from: string): string | null {
    let base: string;
    if (specifier.startsWith('.')) {
      base = path.join(path.dirname(from), specifier);
    } else {
      const alias = this.aliases.find(([prefix]) =>
        specifier.startsWith(prefix),
      );
      if (!alias) return null;
      base = path.join(alias[1], specifier.slice(alias[0].length));
    }
    return path.normalize(base.replace(/\.js$/, '.ts'));
  }
}
