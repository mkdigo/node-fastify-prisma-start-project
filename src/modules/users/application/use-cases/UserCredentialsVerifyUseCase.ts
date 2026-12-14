import { randomUUID } from 'node:crypto';
import { User } from '#modules/users/domain/entities/User.js';
import { IUserRepository } from '#modules/users/domain/repositories/IUserRepository.js';
import { IPasswordHasher } from '#modules/users/application/ports/IPasswordHasher.js';
import { AuthenticationError } from '#shared/domain/errors/AppError.js';

type TInput = {
  username: string;
  password: string;
};

export class UserCredentialsVerifyUseCase {
  /**
   * Hash de uma senha aleatória, usado quando o usuário não existe. A
   * comparação leva o mesmo tempo que a de um usuário real, para que o tempo
   * de resposta não revele quais usernames existem. É gerado uma única vez.
   */
  private static dummyHash: Promise<string> | undefined;

  constructor(
    private userRepository: IUserRepository,
    private passwordHasher: IPasswordHasher,
  ) {}

  private getDummyHash(): Promise<string> {
    UserCredentialsVerifyUseCase.dummyHash ??= this.passwordHasher
      .hashPassword(randomUUID())
      .catch((error) => {
        // Não guarda uma falha: a próxima chamada tenta gerar de novo.
        UserCredentialsVerifyUseCase.dummyHash = undefined;
        throw error;
      });
    return UserCredentialsVerifyUseCase.dummyHash;
  }

  /** Lança o mesmo erro para usuário inexistente e para senha errada. */
  async execute(input: TInput): Promise<User> {
    const foundUser = await this.userRepository.findByUsername(input.username);
    const isValidPassword = await this.passwordHasher.comparePassword(
      input.password,
      foundUser?.password || (await this.getDummyHash()),
    );
    if (!foundUser || !isValidPassword)
      throw new AuthenticationError('Invalid credentials');
    return foundUser;
  }
}
