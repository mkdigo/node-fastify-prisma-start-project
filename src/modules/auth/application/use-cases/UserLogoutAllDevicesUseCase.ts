import { ITokenRepository } from '#modules/auth/domain/repositories/ITokenRepository.js';

export class UserLogoutAllDevicesUseCase {
  constructor(private tokenRepository: ITokenRepository) {}

  /** Revoga todas as sessões do usuário. */
  async execute(userId: string): Promise<void> {
    await this.tokenRepository.banAll(userId);
  }
}
