import { IUserRepository } from '#modules/users/domain/repositories/IUserRepository.js';
import { NotFoundError } from '#shared/domain/errors/AppError.js';

export class UserDeleteUseCase {
  constructor(private userRepository: IUserRepository) {}

  async execute(id: string): Promise<void> {
    const foundUser = await this.userRepository.findById(id);
    if (!foundUser)
      throw new NotFoundError('User not found');
    await this.userRepository.delete(id);
  }
}
