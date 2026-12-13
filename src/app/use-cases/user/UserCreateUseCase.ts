import { User } from '#domain/entities/User.js';
import { IUserRepository } from '#domain/repositories/IUserRepository.js';
import { Exception } from '#/Exception.js';
import { IPasswordHasher } from '#domain/services/IPasswordHasher.js';
import { UserCreateInputDTO } from '#app/dtos/user/UserCreateInputDTO.js';

export class UserCreateUseCase {
  constructor(
    private userRepository: IUserRepository,
    private passwordHasher: IPasswordHasher,
  ) {}

  public async execute(input: UserCreateInputDTO): Promise<User> {
    const emailExist = await this.userRepository.findByEmail(input.email);
    if (emailExist)
      throw new Exception({
        code: 409,
        message: 'This email has already been taken.',
      });
    const usernameExist = await this.userRepository.findByUsername(
      input.username,
    );
    if (usernameExist)
      throw new Exception({
        code: 409,
        message: 'This username has already been taken.',
      });
    const { password, ...data } = input;
    const passwordHash = await this.passwordHasher.hashPassword(password.value);
    const newUser = this.userRepository.create({ ...data, passwordHash });
    return newUser;
  }
}
