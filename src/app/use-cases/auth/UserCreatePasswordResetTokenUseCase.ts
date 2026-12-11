import { randomUUID } from 'crypto';
import { UserCreatePasswordResetTokenInputDTO } from '#app/dtos/user/UserCreatePasswordResetTokenInputDTO.js';
import { ITokenManager } from '#domain/auth/ITokenManager.js';
import { ICodeRepository } from '#domain/repositories/ICodeRepository.js';
import { ITokenRepository } from '#domain/repositories/ITokenRepository.js';
import { IUserRepository } from '#domain/repositories/IUserRepository.js';
import { Exception } from '#/Exception.js';

export class UserCreatePasswordResetTokenUseCase {
  constructor(
    private userRepository: IUserRepository,
    private codeRepository: ICodeRepository,
    private tokenRepository: ITokenRepository,
    private tokenManager: ITokenManager,
  ) {}

  async execute(
    input: UserCreatePasswordResetTokenInputDTO,
  ): Promise<{ token: string }> {
    const foundUser = await this.userRepository.findByEmail(input.email);

    if (!foundUser)
      throw new Exception({ code: 401, message: 'Invalid credentials' });

    const code = await this.codeRepository.findByUserId(foundUser.id);

    if (!code || code.type !== 'password_reset')
      throw new Exception({ code: 401, message: 'Invalid credentials' });

    const isValidCode = code.compare(input.code);

    if (!isValidCode) {
      const attempts = code.attempts + 1;
      if (attempts < 5)
        await this.codeRepository.attemptsUpdate({ id: code.id, attempts });
      else await this.codeRepository.deleteAll(foundUser.id);
      throw new Exception({ code: 401, message: 'Invalid credentials' });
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

    this.codeRepository.deleteAll(foundUser.id);
    this.tokenRepository.create({
      id: token.id,
      user_id: foundUser.id,
      session_id: sessionId,
    });

    return { token: token.content };
  }
}
