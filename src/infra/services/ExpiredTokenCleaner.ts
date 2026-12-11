import { ITokenRepository } from '#domain/repositories/ITokenRepository.js';
import { Logger } from '#/Logger.js';

export class ExpiredTokenCleaner {
  public static readonly INTERVAL_MS = 60 * 60 * 1000;

  private timer?: NodeJS.Timeout;

  constructor(
    private readonly tokenRepository: ITokenRepository,
    private readonly logger: Pick<Logger, 'error'> = new Logger(),
  ) {}

  public start(): void {
    if (this.timer) return;
    void this.clean();
    this.timer = setInterval(() => void this.clean(), ExpiredTokenCleaner.INTERVAL_MS);
    this.timer.unref();
  }

  public stop(): void {
    clearInterval(this.timer);
    this.timer = undefined;
  }

  public async clean(): Promise<number> {
    try {
      return await this.tokenRepository.deleteExpired();
    } catch (error) {
      await this.logger.error(error, { endpoint: 'ExpiredTokenCleaner' });
      return 0;
    }
  }
}
