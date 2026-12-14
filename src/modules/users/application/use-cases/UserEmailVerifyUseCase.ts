import type { IAuthApi, SessionTokensDTO } from '#modules/auth/index.js';
import { IUserRepository } from '#modules/users/domain/repositories/IUserRepository.js';
import { AuthenticationError } from '#shared/domain/errors/AppError.js';
import { UserEmailVerifyInputDTO } from '#modules/users/application/dtos/UserEmailVerifyInputDTO.js';

export class UserEmailVerifyUseCase {
  constructor(
    private userRepository: IUserRepository,
    private auth: Pick<IAuthApi, 'verifySecurityCode' | 'openSession'>,
  ) {}

  public async execute(
    input: UserEmailVerifyInputDTO,
  ): Promise<SessionTokensDTO> {
    const foundUser = await this.userRepository.findByEmail(input.email);

    if (!foundUser)
      throw new AuthenticationError('Invalid credentials');

    // Lança 'Invalid credentials' em qualquer falha e consome o código.
    await this.auth.verifySecurityCode(
      foundUser.id,
      input.code,
      'email_verification',
    );

    await this.userRepository.emailVerify(foundUser.id);

    return await this.auth.openSession(foundUser.id);
  }
}
