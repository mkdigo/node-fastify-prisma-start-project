import { User } from '#modules/users/domain/entities/User.js';
import { IUserRepository } from '#modules/users/domain/repositories/IUserRepository.js';

export class UserListUseCase {
  constructor(private userRepository: IUserRepository) {}

  public async execute(search: string): Promise<User[]> {
    return await this.userRepository.list(search);
  }
}
