import { ModuleName } from './ModuleName.js';

describe('ModuleName', () => {
  it('should derive the names used in the code', () => {
    const name = new ModuleName('purchase-orders');
    expect(name.folder).toBe('purchase-orders');
    expect(name.pascal).toBe('PurchaseOrders');
    expect(name.camel).toBe('purchaseOrders');
    expect(name.entity).toBe('PurchaseOrder');
  });

  it('should turn "ies" into "y"', () => {
    expect(new ModuleName('categories').entity).toBe('Category');
  });

  it('should use the informed entity', () => {
    expect(new ModuleName('staff', 'Employee').entity).toBe('Employee');
  });

  it('should ask for the entity when the plural is not simple', () => {
    expect(() => new ModuleName('staff')).toThrow(/Informe-a/);
    expect(() => new ModuleName('address')).toThrow(/Informe-a/);
  });

  it.each(['../evil', 'a/b', 'a\\b', 'Customers', 'customers-', '-x', '1x', ''])(
    'should refuse the folder name %p',
    (folder) => {
      expect(() => new ModuleName(folder, 'X')).toThrow(/inválido/);
    },
  );

  it.each(['customer', '../X', 'Cus-tomer', ''])(
    'should refuse the entity name %p',
    (entity) => {
      expect(() => new ModuleName('customers', entity)).toThrow(/inválido/);
    },
  );
});
