import { User } from '#modules/users/domain/entities/User.js';
import { IUserRepository } from '#modules/users/domain/repositories/IUserRepository.js';
import { ConflictError, NotFoundError } from '#shared/domain/errors/AppError.js';
import { UserUpdateInputDTO } from '#modules/users/application/dtos/UserUpdateInputDTO.js';

export class UserUpdateUseCase {
  constructor(private userRepository: IUserRepository) {}

  public async execute(id: string, input: UserUpdateInputDTO): Promise<User> {
    const foundUser = await this.userRepository.findById(id);

    if (!foundUser)
      throw new NotFoundError('User not found.');

    if (input.username && input.username !== foundUser.username) {
      const usernameExist = await this.userRepository.findByUsername(
        input.username,
      );
      if (usernameExist)
        throw new ConflictError('This username has already been taken.');
    }

    const updatedUser = foundUser.updateProfile(input);

    return this.userRepository.update(id, updatedUser);
  }
}
