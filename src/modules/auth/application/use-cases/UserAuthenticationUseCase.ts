import { randomUUID } from 'node:crypto';
import { IUserRepository } from '#modules/users/domain/repositories/IUserRepository.js';
import { IPasswordHasher } from '#modules/users/application/ports/IPasswordHasher.js';
import { AuthenticationError, EmailNotVerifiedError } from '#shared/domain/errors/AppError.js';
import { UserAuthenticationInputDTO } from '#modules/auth/application/dtos/UserAuthenticationInputDTO.js';
import { SessionTokensDTO } from '#modules/auth/application/dtos/SessionTokensDTO.js';
import { SessionTokenIssuer } from '#modules/auth/application/services/SessionTokenIssuer.js';

export class UserAuthenticationUseCase {
  /**
   * Hash de uma senha aleatória, usado quando o usuário não existe. A
   * comparação leva o mesmo tempo que a de um usuário real, para que o tempo
   * de resposta não revele quais usernames existem. É gerado uma única vez.
   */
  private static dummyHash: Promise<string> | undefined;

  constructor(
    private userRepository: IUserRepository,
    private passwordHasher: IPasswordHasher,
    private sessionTokenIssuer: SessionTokenIssuer,
  ) {}

  private getDummyHash(): Promise<string> {
    UserAuthenticationUseCase.dummyHash ??= this.passwordHasher
      .hashPassword(randomUUID())
      .catch((error) => {
        // Não guarda uma falha: a próxima chamada tenta gerar de novo.
        UserAuthenticationUseCase.dummyHash = undefined;
        throw error;
      });
    return UserAuthenticationUseCase.dummyHash;
  }

  async execute(
    input: UserAuthenticationInputDTO,
  ): Promise<SessionTokensDTO> {
    const foundUser = await this.userRepository.findByUsername(input.username);
    const isValidPassword = await this.passwordHasher.comparePassword(
      input.password,
      foundUser?.password || (await this.getDummyHash()),
    );
    if (!foundUser || !isValidPassword)
      throw new AuthenticationError('Invalid credentials');
    if (!foundUser.email_verified_at)
      throw new EmailNotVerifiedError('Unverified email');

    return await this.sessionTokenIssuer.issue(foundUser.id);
  }
}
