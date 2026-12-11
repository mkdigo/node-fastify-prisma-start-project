import { randomUUID } from 'crypto';
import { ITokenManager } from '#domain/auth/ITokenManager.js';
import { ITokenRepository } from '#domain/repositories/ITokenRepository.js';
import { UserAuthenticationOutputDTO } from '#app/dtos/user/UserAuthenticationOutputDTO.js';

/**
 * Único ponto de emissão do par access/refresh token.
 * Garante que os dois tokens tenham o tipo correto e pertençam à mesma sessão.
 */
export class SessionTokenIssuer {
  constructor(
    private tokenManager: ITokenManager,
    private tokenRepository: ITokenRepository,
  ) {}

  /**
   * @param sessionId Informe para manter a sessão atual (rotação do refresh
   * token). Omita para iniciar uma nova sessão (login).
   */
  public async issue(
    userId: string,
    sessionId: string = randomUUID(),
  ): Promise<UserAuthenticationOutputDTO> {
    const token = this.tokenManager.create({
      userId,
      sessionId,
      type: 'access',
    });
    const refreshToken = this.tokenManager.create(
      {
        userId,
        sessionId,
        type: 'refresh',
      },
      {
        expiresIn: '7days',
      },
    );

    await this.tokenRepository.create({
      id: token.id,
      user_id: userId,
      session_id: sessionId,
      expires_at: token.expiresAt,
    });
    await this.tokenRepository.create({
      id: refreshToken.id,
      user_id: userId,
      session_id: sessionId,
      expires_at: refreshToken.expiresAt,
    });

    return { token, refreshToken };
  }
}
