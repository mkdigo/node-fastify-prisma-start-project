import { User } from '#modules/users/domain/entities/User.js';
import { IUserRepository } from '#modules/users/domain/repositories/IUserRepository.js';

export class UserFindByIdUseCase {
  constructor(private userRepository: IUserRepository) {}

  async execute(id: string): Promise<User | null> {
    return await this.userRepository.findById(id);
  }
}
