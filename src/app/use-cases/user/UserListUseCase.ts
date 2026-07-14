import { User } from '#domain/entities/User.js';
import { IUserRepository } from '#domain/repositories/IUserRepository.js';

export class UserListUseCase {
  constructor(private userRepository: IUserRepository) {}

  public async execute(search: string): Promise<User[]> {
    return await this.userRepository.list(search);
  }
}
