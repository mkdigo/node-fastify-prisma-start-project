import { User } from '#modules/users/domain/entities/User.js';
import { IUserRepository } from '#modules/users/domain/repositories/IUserRepository.js';
import { ConflictError } from '#shared/domain/errors/AppError.js';
import { IPasswordHasher } from '#modules/users/application/ports/IPasswordHasher.js';
import { UserCreateInputDTO } from '#modules/users/application/dtos/UserCreateInputDTO.js';

export class UserCreateUseCase {
  constructor(
    private userRepository: IUserRepository,
    private passwordHasher: IPasswordHasher,
  ) {}

  public async execute(input: UserCreateInputDTO): Promise<User> {
    const emailExist = await this.userRepository.findByEmail(input.email);
    if (emailExist)
      throw new ConflictError('This email has already been taken.');
    const usernameExist = await this.userRepository.findByUsername(
      input.username,
    );
    if (usernameExist)
      throw new ConflictError('This username has already been taken.');
    const { password, ...data } = input;
    const passwordHash = await this.passwordHasher.hashPassword(password.value);
    const newUser = this.userRepository.create({ ...data, passwordHash });
    return newUser;
  }
}
