import type { IAuthApi } from '#modules/auth/index.js';
import { User } from '#modules/users/domain/entities/User.js';
import { UserCreateInputDTO } from '#modules/users/application/dtos/UserCreateInputDTO.js';
import { UserCreateUseCase } from '#modules/users/application/use-cases/UserCreateUseCase.js';

/** Cadastro: cria o usuário e envia o código de verificação do e-mail. */
export class UserRegisterUseCase {
  constructor(
    private userCreate: UserCreateUseCase,
    private auth: Pick<IAuthApi, 'sendSecurityCode'>,
  ) {}

  async execute(input: UserCreateInputDTO): Promise<User> {
    const user = await this.userCreate.execute(input);
    // Espera o envio: se o SMTP falhar, o erro chega ao cliente (ver as
    // observações fora do escopo no REFACTURE.md).
    await this.auth.sendSecurityCode(user.email, 'email_verification');
    return user;
  }
}
