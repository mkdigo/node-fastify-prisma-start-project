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

export class Code {
  public static readonly MAX_ATTEMPTS = 5;

  public id: string;
  public user_id: string;
  /** Hash do código (ICodeHasher), nunca o código em texto. */
  public code: string;
  public type: TCodeType;
  public expires_in: number;
  public attempts: number;

  constructor(input: TConstructorInput) {
    this.id = input.id;
    this.user_id = input.user_id;
    this.code = input.code;
    this.type = input.type;
    this.expires_in = input.expires_in;
    this.attempts = input.attempts;
  }

  public static create(input: TCreateInput): Code {
    const uuid = randomUUID();
    const now = new Date();
    return new Code({
      id: uuid,
      user_id: input.user_id,
      code: input.code,
      type: input.type,
      expires_in: Math.round((now.getTime() + 10 * 60 * 1000) / 1000),
      attempts: 0,
    });
  }

  /**
   * Compara o hash do código digitado com o hash gravado, em tempo
   * constante, e verifica a validade.
   */
  public compare(codeHash: string): boolean {
    const stored = Buffer.from(this.code);
    const received = Buffer.from(codeHash);
    const isSameCode =
      stored.length === received.length && timingSafeEqual(stored, received);
    const isNotExpired = this.expires_in >= Math.round(Date.now() / 1000);

    return isSameCode && isNotExpired;
  }
}
