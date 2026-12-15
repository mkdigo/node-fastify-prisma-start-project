/**
 * Nome de um módulo novo e as formas usadas no código.
 * Ex.: 'purchase-orders' -> PurchaseOrders, purchaseOrders, entidade PurchaseOrder.
 */
export class ModuleName {
  // Só letras minúsculas, números e hífen: o nome vira caminho de pasta.
  private static readonly FOLDER = /^[a-z][a-z0-9]*(-[a-z0-9]+)*$/;
  private static readonly ENTITY = /^[A-Z][A-Za-z0-9]*$/;

  readonly folder: string;
  readonly pascal: string;
  readonly camel: string;
  readonly entity: string;

  constructor(folder: string, entity?: string) {
    if (!ModuleName.FOLDER.test(folder)) {
      throw new Error(
        `Nome de módulo inválido: "${folder}". Use letras minúsculas, números e hífen (ex.: purchase-orders).`,
      );
    }
    if (entity !== undefined && !ModuleName.ENTITY.test(entity)) {
      throw new Error(
        `Nome de entidade inválido: "${entity}". Use PascalCase (ex.: PurchaseOrder).`,
      );
    }

    this.folder = folder;
    this.pascal = folder
      .split('-')
      .map((part) => part[0].toUpperCase() + part.slice(1))
      .join('');
    this.camel = this.pascal[0].toLowerCase() + this.pascal.slice(1);
    this.entity = entity ?? ModuleName.singular(this.pascal);
  }

  /** Plural simples do inglês; nos outros casos, informe a entidade. */
  private static singular(plural: string): string {
    if (plural.endsWith('ies')) return plural.slice(0, -3) + 'y';
    if (plural.endsWith('s') && !plural.endsWith('ss')) {
      return plural.slice(0, -1);
    }
    throw new Error(
      `Não deu para deduzir a entidade de "${plural}". Informe-a: npm run make:module -- <módulo> <Entidade>`,
    );
  }
}
