import type { IUsersApi } from '#modules/users/index.js';
import { EmailNotVerifiedError } from '#shared/domain/errors/AppError.js';
import { UserAuthenticationInputDTO } from '#modules/auth/application/dtos/UserAuthenticationInputDTO.js';
import { SessionTokensDTO } from '#modules/auth/application/dtos/SessionTokensDTO.js';
import { SessionTokenIssuer } from '#modules/auth/application/services/SessionTokenIssuer.js';

export class UserAuthenticationUseCase {
  constructor(
    private users: Pick<IUsersApi, 'verifyCredentials'>,
    private sessionTokenIssuer: SessionTokenIssuer,
  ) {}

  async execute(
    input: UserAuthenticationInputDTO,
  ): Promise<SessionTokensDTO> {
    // Lança 'Invalid credentials' com o mesmo tempo, exista o usuário ou não.
    const user = await this.users.verifyCredentials(
      input.username,
      input.password,
    );
    if (!user.emailVerified)
      throw new EmailNotVerifiedError('Unverified email');

    return await this.sessionTokenIssuer.issue(user.id);
  }
}
