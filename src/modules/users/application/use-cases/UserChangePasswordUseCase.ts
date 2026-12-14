import { ITokenRepository } from '#modules/auth/domain/repositories/ITokenRepository.js';
import { IUserRepository } from '#modules/users/domain/repositories/IUserRepository.js';
import { IPasswordHasher } from '#modules/users/application/ports/IPasswordHasher.js';
import { Password } from '#modules/users/domain/value-objects/Password.js';

export class UserChangePasswordUseCase {
  constructor(
    private userRepository: IUserRepository,
    private tokenRepository: ITokenRepository,
    private passwordHasher: IPasswordHasher,
  ) {}

  async execute(userId: string, newPassword: Password): Promise<void> {
    const passwordHash = await this.passwordHasher.hashPassword(
      newPassword.value,
    );
    await this.userRepository.changePassword(userId, passwordHash);
    await this.tokenRepository.banAll(userId);
  }
}
