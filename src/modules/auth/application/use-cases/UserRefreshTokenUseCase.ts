import { ITokenManager } from '#modules/auth/application/ports/ITokenManager.js';
import { ITokenRepository } from '#modules/auth/domain/repositories/ITokenRepository.js';
import { AuthenticationError } from '#shared/domain/errors/AppError.js';
import { SessionTokensDTO } from '#modules/auth/application/dtos/SessionTokensDTO.js';
import { SessionTokenIssuer } from '#modules/auth/application/services/SessionTokenIssuer.js';

export class UserRefreshTokenUseCase {
  constructor(
    private tokenRepository: ITokenRepository,
    private tokenManager: ITokenManager,
    private sessionTokenIssuer: SessionTokenIssuer,
  ) {}

  public async execute(
    refreshToken: string,
  ): Promise<SessionTokensDTO> {
    const { id, userId, sessionId, type } =
      this.tokenManager.verify(refreshToken);

    if (type !== 'refresh')
      throw new AuthenticationError('Invalid refresh token');

    // Um registro de outro usuário ou sessão: só com um JWT forjado.
    const stored = await this.tokenRepository.findById(id);
    if (stored && !stored.belongsTo(userId, sessionId))
      throw new AuthenticationError('Invalid refresh token');

    const consumed = await this.tokenRepository.consume(id);

    if (!consumed) {
      await this.tokenRepository.banAll(userId);
      throw new AuthenticationError('Invalid refresh token');
    }

    return await this.sessionTokenIssuer.issue(userId, sessionId);
  }
}
