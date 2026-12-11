import { ICodeRepository } from '#domain/repositories/ICodeRepository.js';
import { IUserRepository } from '#domain/repositories/IUserRepository.js';
import { Exception } from '#/Exception.js';
import { Code } from '#domain/entities/Code.js';
import { ICodeHasher } from '#domain/services/ICodeHasher.js';
import { UserEmailVerifyInputDTO } from '#app/dtos/user/UserEmailVerifyInputDTO.js';
import { UserEmailVerifyOutputDTO } from '#app/dtos/user/UserEmailVerifyOutputDTO.js';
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
      throw new Exception({ code: 401, message: 'Invalid credentials' });

    const code = await this.codeRepository.findByUserId(foundUser.id);

    if (!code || code.type !== 'email_verification')
      throw new Exception({ code: 401, message: 'Invalid credentials' });

    const canAttempt = await this.codeRepository.incrementAttempts(
      code.id,
      Code.MAX_ATTEMPTS,
    );

    if (!canAttempt) {
      await this.codeRepository.deleteAll(foundUser.id);
      throw new Exception({ code: 401, message: 'Invalid credentials' });
    }

    if (!code.compare(this.codeHasher.hash(input.code))) {
      if (code.attempts + 1 >= Code.MAX_ATTEMPTS)
        await this.codeRepository.deleteAll(foundUser.id);
      throw new Exception({ code: 401, message: 'Invalid credentials' });
    }

    await this.codeRepository.deleteAll(foundUser.id);
    await this.userRepository.emailVerify(foundUser.id);

    return await this.sessionTokenIssuer.issue(foundUser.id);
  }
}
