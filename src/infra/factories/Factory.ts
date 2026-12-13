export class Factory {
  protected static instances: Map<string, any> = new Map();

  protected static make<T>(key: string, create: () => T): T {
    if (!this.instances.has(key)) {
      this.instances.set(key, create());
    }

    return this.instances.get(key);
  }
}
