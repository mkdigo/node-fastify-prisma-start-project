import { Logger } from '#shared/infra/logging/Logger.js';

export type TCleanupTarget = {
  name: string;
  repository: { deleteExpired(): Promise<number> };
};

export class ExpiredDataCleaner {
  public static readonly INTERVAL_MS = 60 * 60 * 1000;

  private timer?: NodeJS.Timeout;

  constructor(
    private readonly targets: TCleanupTarget[],
    private readonly logger: Pick<Logger, 'error'> = new Logger(),
  ) {}

  public start(): void {
    if (this.timer) return;
    void this.clean();
    this.timer = setInterval(() => void this.clean(), ExpiredDataCleaner.INTERVAL_MS);
    this.timer.unref();
  }

  public stop(): void {
    clearInterval(this.timer);
    this.timer = undefined;
  }

  /** Retorna quantos registros foram apagados em cada alvo. */
  public async clean(): Promise<Record<string, number>> {
    const deleted: Record<string, number> = {};
    for (const { name, repository } of this.targets) {
      try {
        deleted[name] = await repository.deleteExpired();
      } catch (error) {
        deleted[name] = 0;
        await this.logger.error(error, { endpoint: `ExpiredDataCleaner:${name}` });
      }
    }
    return deleted;
  }
}
