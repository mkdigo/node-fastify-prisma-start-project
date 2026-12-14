import { ITokenRepository } from '#modules/auth/domain/repositories/ITokenRepository.js';

export class UserLogoutUseCase {
  constructor(private tokenRepository: ITokenRepository) {}

  /** Revoga o access e o refresh token da sessão atual. */
  async execute(sessionId: string): Promise<void> {
    await this.tokenRepository.banSession(sessionId);
  }
}
