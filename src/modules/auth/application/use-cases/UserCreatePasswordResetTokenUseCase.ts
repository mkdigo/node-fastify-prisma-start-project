import { randomUUID } from 'crypto';
import { UserCreatePasswordResetTokenInputDTO } from '#modules/auth/application/dtos/UserCreatePasswordResetTokenInputDTO.js';
import { ITokenManager } from '#modules/auth/application/ports/ITokenManager.js';
import { ITokenRepository } from '#modules/auth/domain/repositories/ITokenRepository.js';
import { SecurityCodeVerifier } from '#modules/auth/application/services/SecurityCodeVerifier.js';
import type { IUsersApi } from '#modules/users/index.js';
import { TokenPolicy } from '#modules/auth/domain/policies/TokenPolicy.js';
import { AuthenticationError } from '#shared/domain/errors/AppError.js';

export class UserCreatePasswordResetTokenUseCase {
  constructor(
    private users: Pick<IUsersApi, 'findByEmail'>,
    private securityCodeVerifier: SecurityCodeVerifier,
    private tokenRepository: ITokenRepository,
    private tokenManager: ITokenManager,
  ) {}

  async execute(
    input: UserCreatePasswordResetTokenInputDTO,
  ): Promise<{ token: string }> {
    const foundUser = await this.users.findByEmail(input.email);

    if (!foundUser)
      throw new AuthenticationError('Invalid credentials');

    await this.securityCodeVerifier.verify(
      foundUser.id,
      input.code,
      'password_reset',
    );

    // O token de redefinição de senha tem uma sessão própria, isolada das
    // sessões de login.
    const sessionId = randomUUID();
    const token = this.tokenManager.create(
      {
        userId: foundUser.id,
        sessionId,
        type: 'password-reset',
      },
      {
        expiresIn: `${TokenPolicy.PASSWORD_RESET_TOKEN_MINUTES}m` as const,
      },
    );

    await this.tokenRepository.create({
      id: token.id,
      user_id: foundUser.id,
      session_id: sessionId,
      expires_at: token.expiresAt,
    });

    return { token: token.content };
  }
}
