import { randomUUID } from 'crypto';
import { UserCreatePasswordResetTokenInputDTO } from '#modules/auth/application/dtos/UserCreatePasswordResetTokenInputDTO.js';
import { ITokenManager } from '#modules/auth/application/ports/ITokenManager.js';
import { ICodeRepository } from '#modules/auth/domain/repositories/ICodeRepository.js';
import { ITokenRepository } from '#modules/auth/domain/repositories/ITokenRepository.js';
import { IUserRepository } from '#modules/users/domain/repositories/IUserRepository.js';
import { AuthenticationError } from '#shared/domain/errors/AppError.js';
import { Code } from '#modules/auth/domain/entities/Code.js';
import { ICodeHasher } from '#modules/auth/application/ports/ICodeHasher.js';

export class UserCreatePasswordResetTokenUseCase {
  constructor(
    private userRepository: IUserRepository,
    private codeRepository: ICodeRepository,
    private tokenRepository: ITokenRepository,
    private tokenManager: ITokenManager,
    private codeHasher: ICodeHasher,
  ) {}

  async execute(
    input: UserCreatePasswordResetTokenInputDTO,
  ): Promise<{ token: string }> {
    const foundUser = await this.userRepository.findByEmail(input.email);

    if (!foundUser)
      throw new AuthenticationError('Invalid credentials');

    const code = await this.codeRepository.findByUserId(foundUser.id);

    if (!code || code.type !== 'password_reset')
      throw new AuthenticationError('Invalid credentials');

    const canAttempt = await this.codeRepository.incrementAttempts(
      code.id,
      Code.MAX_ATTEMPTS,
    );

    if (!canAttempt) {
      await this.codeRepository.deleteAll(foundUser.id);
      throw new AuthenticationError('Invalid credentials');
    }

    if (!code.compare(this.codeHasher.hash(input.code))) {
      if (code.attempts + 1 >= Code.MAX_ATTEMPTS)
        await this.codeRepository.deleteAll(foundUser.id);
      throw new AuthenticationError('Invalid credentials');
    }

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
        expiresIn: '10m',
      },
    );

    await this.codeRepository.deleteAll(foundUser.id);
    await this.tokenRepository.create({
      id: token.id,
      user_id: foundUser.id,
      session_id: sessionId,
      expires_at: token.expiresAt,
    });

    return { token: token.content };
  }
}
