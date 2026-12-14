import { SourceImports, TSourceImport } from './SourceImports.js';

// Módulos nativos permitidos no domínio: gerar ids e comparar em tempo
// constante (SecurityCode). Qualquer outra biblioteca no domínio é violação.
const DOMAIN_ALLOWED_PACKAGES = ['crypto', 'node:crypto'];

const sources = new SourceImports();
const imports = sources.files().flatMap((file) => sources.importsOf(file));
const describeImport = ({ file, specifier }: TSourceImport) =>
  `${file} -> ${specifier}`;

describe('Layer rules', () => {
  it('should read the source files', () => {
    expect(imports.length).toBeGreaterThan(100);
  });

  it('should not let domain import application, infra or packages', () => {
    const violations = imports
      .filter(({ file }) => SourceImports.layerOf(file) === 'domain')
      .filter(({ specifier, target }) =>
        target === null
          ? !DOMAIN_ALLOWED_PACKAGES.includes(specifier)
          : SourceImports.layerOf(target) !== 'domain',
      )
      .map(describeImport);

    expect(violations).toEqual([]);
  });

  it('should not let application import infra', () => {
    const violations = imports
      .filter(({ file }) => SourceImports.layerOf(file) === 'application')
      .filter(
        ({ target }) =>
          target !== null && SourceImports.layerOf(target) === 'infra',
      )
      .map(describeImport);

    expect(violations).toEqual([]);
  });
});
