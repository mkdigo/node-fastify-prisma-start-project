import type { IAuthApi } from '#modules/auth/index.js';
import { User } from '#modules/users/domain/entities/User.js';
import { UserCreateInputDTO } from '#modules/users/application/dtos/UserCreateInputDTO.js';
import { UserCreateUseCase } from '#modules/users/application/use-cases/UserCreateUseCase.js';

/** Cadastro: cria o usuário e envia o código de verificação do e-mail. */
export class UserRegisterUseCase {
  constructor(
    private userCreate: UserCreateUseCase,
    private auth: Pick<IAuthApi, 'sendSecurityCodeInBackground'>,
  ) {}

  async execute(input: UserCreateInputDTO): Promise<User> {
    const user = await this.userCreate.execute(input);
    // Sem esperar o SMTP: o usuário já foi criado, então uma falha no envio
    // vai só para o log, e o código pode ser reenviado em /codes/email-verify.
    await this.auth.sendSecurityCodeInBackground(user.email, 'email_verification');
    return user;
  }
}
