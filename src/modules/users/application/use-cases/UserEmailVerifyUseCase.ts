import { ICodeRepository } from '#domain/repositories/ICodeRepository.js';
import { IUserRepository } from '#modules/users/domain/repositories/IUserRepository.js';
import { AuthenticationError } from '#shared/domain/errors/AppError.js';
import { Code } from '#domain/entities/Code.js';
import { ICodeHasher } from '#domain/services/ICodeHasher.js';
import { UserEmailVerifyInputDTO } from '#modules/users/application/dtos/UserEmailVerifyInputDTO.js';
import { UserEmailVerifyOutputDTO } from '#modules/users/application/dtos/UserEmailVerifyOutputDTO.js';
import { SessionTokenIssuer } from '#app/services/SessionTokenIssuer.js';

export class UserEmailVerifyUseCase {
  constructor(
    private userRepository: IUserRepository,
    private codeRepository: ICodeRepository,
    private sessionTokenIssuer: SessionTokenIssuer,
    private codeHasher: ICodeHasher,
  ) {}

  public async execute(
    input: UserEmailVerifyInputDTO,
  ): Promise<UserEmailVerifyOutputDTO> {
    const foundUser = await this.userRepository.findByEmail(input.email);

    if (!foundUser)
      throw new AuthenticationError('Invalid credentials');

    const code = await this.codeRepository.findByUserId(foundUser.id);

    if (!code || code.type !== 'email_verification')
      throw new AuthenticationError('Invalid credentials');

    const canAttempt = await this.codeRepository.incrementAttempts(
      code.id,
      Code.MAX_ATTEMPTS,
    );

    if (!canAttempt) {
      await this.codeRepository.deleteAll(foundUser.id);
      throw new AuthenticationError('Invalid credentials');
    }

    if (!code.compare(this.codeHasher.hash(input.code))) {
      if (code.attempts + 1 >= Code.MAX_ATTEMPTS)
        await this.codeRepository.deleteAll(foundUser.id);
      throw new AuthenticationError('Invalid credentials');
    }

    await this.codeRepository.deleteAll(foundUser.id);
    await this.userRepository.emailVerify(foundUser.id);

    return await this.sessionTokenIssuer.issue(foundUser.id);
  }
}
