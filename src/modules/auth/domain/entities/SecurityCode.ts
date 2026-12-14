import { randomUUID, timingSafeEqual } from 'crypto';

export type TCodeType = 'email_verification' | 'password_reset';

type TConstructorInput = {
  id: string;
  user_id: string;
  code: string;
  type: TCodeType;
  expires_in: number;
  attempts: number;
};

type TCreateInput = Omit<TConstructorInput, 'id' | 'expires_in' | 'attempts'>;

/**
 * Código de segurança: enviado por e-mail para verificar o e-mail ou
 * redefinir a senha. Uso único, expira e tem limite de tentativas.
 * A contagem atômica das tentativas fica no repositório; as regras, aqui.
 */
export class SecurityCode {
  public static readonly MAX_ATTEMPTS = 5;
  public static readonly VALIDITY_MINUTES = 10;

  public readonly id: string;
  public readonly user_id: string;
  /** Hash do código (ICodeHasher), nunca o código em texto. */
  public readonly code: string;
  public readonly type: TCodeType;
  /** Data de expiração, em segundos desde a época Unix. */
  public readonly expires_in: number;
  /** Tentativas já feitas, lidas antes da tentativa atual. */
  public readonly attempts: number;

  constructor(input: TConstructorInput) {
    this.id = input.id;
    this.user_id = input.user_id;
    this.code = input.code;
    this.type = input.type;
    this.expires_in = input.expires_in;
    this.attempts = input.attempts;
  }

  public static create(input: TCreateInput, now = new Date()): SecurityCode {
    const validityMs = SecurityCode.VALIDITY_MINUTES * 60 * 1000;
    return new SecurityCode({
      id: randomUUID(),
      user_id: input.user_id,
      code: input.code,
      type: input.type,
      expires_in: Math.round((now.getTime() + validityMs) / 1000),
      attempts: 0,
    });
  }

  public isFor(type: TCodeType): boolean {
    return this.type === type;
  }

  public isExpired(now = Date.now()): boolean {
    return this.expires_in < Math.round(now / 1000);
  }

  /**
   * Compara o hash do código digitado com o hash gravado, em tempo
   * constante, e verifica a validade.
   */
  public accepts(codeHash: string): boolean {
    const stored = Buffer.from(this.code);
    const received = Buffer.from(codeHash);
    const isSameCode =
      stored.length === received.length && timingSafeEqual(stored, received);

    return isSameCode && !this.isExpired();
  }

  /** Se a tentativa atual falhar, o limite é atingido. */
  public isLastAttempt(): boolean {
    return this.attempts + 1 >= SecurityCode.MAX_ATTEMPTS;
  }
}
