import path from 'node:path';
import { SourceImports } from './SourceImports.js';

const sources = new SourceImports();
const imports = sources.files().flatMap((file) => sources.importsOf(file));

describe('Module rules', () => {
  it('should only let a module use another through its index.ts', () => {
    const violations = imports
      .filter(({ file, target }) => {
        const from = SourceImports.moduleOf(file);
        const to = target && SourceImports.moduleOf(target);
        if (!from || !to || from === to) return false;
        return target !== path.join('src', 'modules', to, 'index.ts');
      })
      .map(({ file, specifier }) => `${file} -> ${specifier}`);

    expect(violations).toEqual([]);
  });

  it('should not let shared import modules, the composition root or old folders', () => {
    const shared = path.join('src', 'shared') + path.sep;
    const violations = imports
      .filter(({ file }) => file.startsWith(shared))
      .filter(({ target }) => target !== null && !target.startsWith(shared))
      .map(({ file, specifier }) => `${file} -> ${specifier}`);

    expect(violations).toEqual([]);
  });

  it('should only let the composition root and the scripts read env', () => {
    const envFile = path.join('src', 'shared', 'infra', 'config', 'env.ts');
    const allowed = [
      path.join('src', 'main.ts'),
      path.join('src', 'main') + path.sep,
      path.join('src', 'scripts') + path.sep,
    ];
    const violations = imports
      .filter(({ target }) => target === envFile)
      .filter(({ file }) => !allowed.some((prefix) => file.startsWith(prefix)))
      .map(({ file, specifier }) => `${file} -> ${specifier}`);

    expect(violations).toEqual([]);
  });

  it('should see imports between modules', () => {
    const crossing = imports.filter(({ file, target }) => {
      const from = SourceImports.moduleOf(file);
      const to = target && SourceImports.moduleOf(target);
      return from && to && from !== to;
    });
    expect(crossing.length).toBeGreaterThan(0);
  });
});
