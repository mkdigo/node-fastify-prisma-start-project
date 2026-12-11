import { ICodeRepository } from '#domain/repositories/ICodeRepository.js';
import { IUserRepository } from '#domain/repositories/IUserRepository.js';
import { Exception } from '#/Exception.js';
import { UserEmailVerifyInputDTO } from '#app/dtos/user/UserEmailVerifyInputDTO.js';
import { UserEmailVerifyOutputDTO } from '#app/dtos/user/UserEmailVerifyOutputDTO.js';
import { SessionTokenIssuer } from '#app/services/SessionTokenIssuer.js';

export class UserEmailVerifyUseCase {
  constructor(
    private userRepository: IUserRepository,
    private codeRepository: ICodeRepository,
    private sessionTokenIssuer: SessionTokenIssuer,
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

    const isValidCode = code.compare(input.code);

    if (!isValidCode) {
      const attempts = code.attempts + 1;
      if (attempts < 5)
        await this.codeRepository.attemptsUpdate({ id: code.id, attempts });
      else await this.codeRepository.deleteAll(foundUser.id);
      throw new Exception({ code: 401, message: 'Invalid credentials' });
    }

    await this.codeRepository.deleteAll(foundUser.id);
    await this.userRepository.emailVerify(foundUser.id);

    return await this.sessionTokenIssuer.issue(foundUser.id);
  }
}
