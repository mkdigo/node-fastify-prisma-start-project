import { randomUUID } from 'crypto';
import { ITokenManager } from '#modules/auth/application/ports/ITokenManager.js';
import { ITokenRepository } from '#modules/auth/domain/repositories/ITokenRepository.js';
import { TokenPolicy } from '#modules/auth/domain/policies/TokenPolicy.js';
import { SessionTokensDTO } from '#modules/auth/application/dtos/SessionTokensDTO.js';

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
  ): Promise<SessionTokensDTO> {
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
        expiresIn: `${TokenPolicy.REFRESH_TOKEN_DAYS}days` as const,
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
