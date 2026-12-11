import { Code, TCodeType } from '#domain/entities/Code.js';
import { User } from '#domain/entities/User.js';
import { ICodeRepository } from '#domain/repositories/ICodeRepository.js';
import { IUserRepository } from '#domain/repositories/IUserRepository.js';
import { IRandomCode } from '#domain/services/IRandomCode.js';
import { Email } from '#domain/value-objects/Email.js';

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

  /**
   * Retorna null quando o e-mail não existe, em vez de lançar erro: quem
   * chama deve responder da mesma forma nos dois casos, para não revelar
   * quais e-mails estão cadastrados.
   */
  public async execute(input: TInput): Promise<TOutput | null> {
    const user = await this.userRepository.findByEmail(input.email);
    if (!user) return null;
    const newCode = this.randomCode.alphanumeric();
    const code = await this.codeRepository.create({
      code: newCode,
      user_id: user.id,
      type: input.type,
    });
    return { code, user };
  }
}
