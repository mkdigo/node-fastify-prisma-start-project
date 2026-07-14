import { IUserRepository } from '#domain/repositories/IUserRepository.js';
import { Exception } from '#/Exception.js';

export class UserDeleteUseCase {
  constructor(private userRepository: IUserRepository) {}

  async execute(id: string): Promise<void> {
    const foundUser = await this.userRepository.findById(id);
    if (!foundUser)
      throw new Exception({
        code: 404,
        message: 'User not found',
      });
    await this.userRepository.delete(id);
  }
}
