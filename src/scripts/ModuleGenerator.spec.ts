import fs from 'fs';
import os from 'os';
import path from 'path';
import { ModuleGenerator } from './ModuleGenerator.js';
import { ModuleName } from './ModuleName.js';

describe('ModuleGenerator', () => {
  const realContainer = fs.readFileSync('src/main/Container.ts', 'utf-8');
  let root: string;
  const containerFile = () => path.join(root, 'src', 'main', 'Container.ts');
  const container = () => fs.readFileSync(containerFile(), 'utf-8');
  const moduleDir = (folder: string) => path.join(root, 'src', 'modules', folder);

  beforeEach(() => {
    root = fs.mkdtempSync(path.join(os.tmpdir(), 'make-module-'));
    fs.mkdirSync(path.join(root, 'src', 'main'), { recursive: true });
    fs.writeFileSync(containerFile(), realContainer);
  });

  afterEach(() => {
    fs.rmSync(root, { recursive: true, force: true });
  });

  it('should create the module files', () => {
    const created = new ModuleGenerator(root).generate(new ModuleName('customers'));

    expect(created).toEqual(
      expect.arrayContaining([
        'src/modules/customers/index.ts',
        'src/modules/customers/CustomersModule.ts',
        'src/modules/customers/domain/entities/Customer.ts',
        'src/modules/customers/domain/repositories/ICustomerRepository.ts',
        'src/modules/customers/infra/http/controllers/CustomerController.ts',
        'src/modules/customers/infra/http/routes/CustomerRoutes.ts',
        'src/modules/customers/infra/persistence/.gitkeep',
      ]),
    );
    for (const file of created) expect(fs.existsSync(path.join(root, file))).toBe(true);
  });

  it('should register the module in the real Container', () => {
    new ModuleGenerator(root).generate(new ModuleName('customers'));

    expect(container()).toContain(
      "import { CustomersModule } from '#modules/customers/index.js';",
    );
    expect(container()).toContain(
      'const customers = new CustomersModule(repositories, services, auth);',
    );
    expect(container()).toMatch(/this\.http = \[.*, customers\.routes\];/);
  });

  it('should register a second module after the first', () => {
    const generator = new ModuleGenerator(root);
    generator.generate(new ModuleName('customers'));
    generator.generate(new ModuleName('suppliers'));

    expect(container()).toMatch(/customers\.routes, suppliers\.routes\];/);
    expect(container().indexOf('new SuppliersModule')).toBeGreaterThan(
      container().indexOf('new CustomersModule'),
    );
  });

  it('should put the new routes behind the access token', () => {
    new ModuleGenerator(root).generate(new ModuleName('customers'));
    const routes = fs.readFileSync(
      path.join(moduleDir('customers'), 'infra/http/routes/CustomerRoutes.ts'),
      'utf-8',
    );

    expect(routes).toContain(
      "server.addHook('preHandler', this.authMiddleware.defaultLogin);",
    );
  });

  it('should not touch an existing module', () => {
    fs.mkdirSync(moduleDir('customers'), { recursive: true });
    fs.writeFileSync(path.join(moduleDir('customers'), 'index.ts'), 'keep');

    expect(() =>
      new ModuleGenerator(root).generate(new ModuleName('customers')),
    ).toThrow(/já existe/);
    expect(fs.readFileSync(path.join(moduleDir('customers'), 'index.ts'), 'utf-8')).toBe('keep');
    expect(container()).toBe(realContainer);
  });

  it('should write nothing when the Container has another format', () => {
    fs.writeFileSync(containerFile(), 'export class Container {}');

    expect(() =>
      new ModuleGenerator(root).generate(new ModuleName('customers')),
    ).toThrow(/formato esperado/);
    expect(fs.existsSync(moduleDir('customers'))).toBe(false);
    expect(container()).toBe('export class Container {}');
  });
});
