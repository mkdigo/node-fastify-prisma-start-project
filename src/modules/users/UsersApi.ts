import { IRepositories } from '#/main/Repositories.js';
import { IServices } from '#/main/Services.js';
import { Email } from '#shared/domain/value-objects/Email.js';
import { User } from '#modules/users/domain/entities/User.js';
import { IUserRepository } from '#modules/users/domain/repositories/IUserRepository.js';
import { UserIdentityDTO } from '#modules/users/application/dtos/UserIdentityDTO.js';
import { UserCredentialsVerifyUseCase } from '#modules/users/application/use-cases/UserCredentialsVerifyUseCase.js';

/** O que o módulo users oferece aos outros módulos. */
export interface IUsersApi {
  /**
   * Lança AuthenticationError('Invalid credentials') se o usuário não existir
   * ou a senha não conferir, com o mesmo tempo de resposta nos dois casos.
   */
  verifyCredentials(username: string, password: string): Promise<UserIdentityDTO>;
  findByEmail(email: Email): Promise<UserIdentityDTO | null>;
}

/** Não depende de outros módulos: o Container a cria antes deles. */
export class UsersApi implements IUsersApi {
  private readonly userRepository: IUserRepository;
  private readonly credentialsVerify: UserCredentialsVerifyUseCase;

  constructor(repositories: IRepositories, services: IServices) {
    this.userRepository = repositories.user;
    this.credentialsVerify = new UserCredentialsVerifyUseCase(
      repositories.user,
      services.passwordHasher,
    );
  }

  public async verifyCredentials(
    username: string,
    password: string,
  ): Promise<UserIdentityDTO> {
    const user = await this.credentialsVerify.execute({ username, password });
    return this.toIdentity(user);
  }

  public async findByEmail(email: Email): Promise<UserIdentityDTO | null> {
    const user = await this.userRepository.findByEmail(email);
    return user ? this.toIdentity(user) : null;
  }

  private toIdentity(user: User): UserIdentityDTO {
    return {
      id: user.id,
      email: user.email,
      emailVerified: Boolean(user.email_verified_at),
    };
  }
}
