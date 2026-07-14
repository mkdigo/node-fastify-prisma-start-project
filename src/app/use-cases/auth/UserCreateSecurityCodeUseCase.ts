import { Code, TCodeType } from '#domain/entities/Code.js';
import { User } from '#domain/entities/User.js';
import { ICodeRepository } from '#domain/repositories/ICodeRepository.js';
import { IUserRepository } from '#domain/repositories/IUserRepository.js';
import { IRandomCode } from '#domain/services/IRandomCode.js';
import { Email } from '#domain/value-objects/Email.js';
import { Exception } from '#/Exception.js';

type TOutput = {
  code: Code;
  user: User;
};

type TInput = {
  email: Email;
  type: TCodeType;
};

export class UserCreateSecurityCodeUseCase {
  constructor(
    private userRepository: IUserRepository,
    private codeRepository: ICodeRepository,
    private randomCode: IRandomCode,
  ) {}

  public async execute(input: TInput): Promise<TOutput> {
    const user = await this.userRepository.findByEmail(input.email);
    if (!user) throw new Exception({ code: 404, message: 'Email not found.' });
    const newCode = this.randomCode.alphanumeric();
    const code = await this.codeRepository.create({
      code: newCode,
      user_id: user.id,
      type: input.type,
    });
    return { code, user };
  }
}
