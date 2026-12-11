import { ITokenManager } from '#domain/auth/ITokenManager.js';
import { ITokenRepository } from '#domain/repositories/ITokenRepository.js';
import { Exception } from '#/Exception.js';
import { UserAuthenticationOutputDTO } from '#app/dtos/user/UserAuthenticationOutputDTO.js';
import { SessionTokenIssuer } from '#app/services/SessionTokenIssuer.js';

export class UserRefreshTokenUseCase {
  constructor(
    private tokenRepository: ITokenRepository,
    private tokenManager: ITokenManager,
    private sessionTokenIssuer: SessionTokenIssuer,
  ) {}

  public async execute(
    refreshToken: string,
  ): Promise<UserAuthenticationOutputDTO> {
    const { id, userId, sessionId, type } =
      this.tokenManager.verify(refreshToken);

    if (type !== 'refresh')
      throw new Exception({
        code: 401,
        message: 'Invalid refresh token',
      });

    const consumed = await this.tokenRepository.consume(id);

    if (!consumed) {
      await this.tokenRepository.banAll(userId);
      throw new Exception({
        code: 401,
        message: 'Invalid refresh token',
      });
    }

    return await this.sessionTokenIssuer.issue(userId, sessionId);
  }
}
