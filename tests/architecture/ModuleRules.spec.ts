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

  it('should see imports between modules', () => {
    const crossing = imports.filter(({ file, target }) => {
      const from = SourceImports.moduleOf(file);
      const to = target && SourceImports.moduleOf(target);
      return from && to && from !== to;
    });
    expect(crossing.length).toBeGreaterThan(0);
  });
});
