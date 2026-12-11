import { IUserRepository } from '#domain/repositories/IUserRepository.js';
import { IPasswordHasher } from '#domain/services/IPasswordHasher.js';
import { Exception } from '#/Exception.js';
import { UserAuthenticationInputDTO } from '#app/dtos/user/UserAuthenticationInputDTO.js';
import { UserAuthenticationOutputDTO } from '#app/dtos/user/UserAuthenticationOutputDTO.js';
import { SessionTokenIssuer } from '#app/services/SessionTokenIssuer.js';

export class UserAuthenticationUseCase {
  constructor(
    private userRepository: IUserRepository,
    private passwordHasher: IPasswordHasher,
    private sessionTokenIssuer: SessionTokenIssuer,
  ) {}

  async execute(
    input: UserAuthenticationInputDTO,
  ): Promise<UserAuthenticationOutputDTO> {
    const foundUser = await this.userRepository.findByUsername(input.username);
    const isValidPassword = await this.passwordHasher.comparePassword(
      input.password,
      foundUser?.password || '',
    );
    if (!foundUser || !isValidPassword)
      throw new Exception({ code: 401, message: 'Invalid credentials' });
    if (!foundUser.email_verified_at)
      throw new Exception({ code: 422, message: 'Unverified email' });

    return await this.sessionTokenIssuer.issue(foundUser.id);
  }
}
