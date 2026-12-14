import { TCodeType } from '#modules/auth/domain/entities/Code.js';
import { User } from '#modules/users/domain/entities/User.js';
import { ICodeRepository } from '#modules/auth/domain/repositories/ICodeRepository.js';
import { IUserRepository } from '#modules/users/domain/repositories/IUserRepository.js';
import { ICodeHasher } from '#modules/auth/application/ports/ICodeHasher.js';
import { IRandomCode } from '#modules/auth/application/ports/IRandomCode.js';
import { Email } from '#shared/domain/value-objects/Email.js';

type TOutput = {
  code: string;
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
    private codeHasher: ICodeHasher,
  ) {}

  /**
   * Retorna null quando o e-mail não existe, em vez de lançar erro: quem
   * chama deve responder da mesma forma nos dois casos, para não revelar
   * quais e-mails estão cadastrados.
   */
  public async execute(input: TInput): Promise<TOutput | null> {
    const user = await this.userRepository.findByEmail(input.email);
    if (!user) return null;
    const code = this.randomCode.alphanumeric();
    await this.codeRepository.create({
      code: this.codeHasher.hash(code),
      user_id: user.id,
      type: input.type,
    });
    return { code, user };
  }
}
