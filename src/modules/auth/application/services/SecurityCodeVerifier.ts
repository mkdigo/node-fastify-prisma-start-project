import { SecurityCode, TCodeType } from '#modules/auth/domain/entities/SecurityCode.js';
import { ISecurityCodeRepository } from '#modules/auth/domain/repositories/ISecurityCodeRepository.js';
import { ICodeHasher } from '#modules/auth/application/ports/ICodeHasher.js';
import { AuthenticationError } from '#shared/domain/errors/AppError.js';

export class SecurityCodeVerifier {
  constructor(
    private codeRepository: ISecurityCodeRepository,
    private codeHasher: ICodeHasher,
  ) {}

  /**
   * Confere o código do usuário e o apaga (uso único). Todos os caminhos de
   * falha lançam o mesmo erro. A tentativa é contada no banco, de forma
   * atômica, antes da comparação; no limite, os códigos são apagados.
   */
  async verify(userId: string, plainCode: string, type: TCodeType): Promise<void> {
    const code = await this.codeRepository.findByUserId(userId);

    if (!code || !code.isFor(type))
      throw new AuthenticationError('Invalid credentials');

    const canAttempt = await this.codeRepository.incrementAttempts(
      code.id,
      SecurityCode.MAX_ATTEMPTS,
    );

    if (!canAttempt) {
      await this.codeRepository.deleteAll(userId);
      throw new AuthenticationError('Invalid credentials');
    }

    if (!code.accepts(this.codeHasher.hash(plainCode))) {
      if (code.isLastAttempt())
        await this.codeRepository.deleteAll(userId);
      throw new AuthenticationError('Invalid credentials');
    }

    await this.codeRepository.deleteAll(userId);
  }
}
