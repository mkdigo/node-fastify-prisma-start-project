import { Code, TCodeType } from '#modules/auth/domain/entities/Code.js';

export type TCreateInput = {
  user_id: string;
  code: string;
  type: TCodeType;
};

export interface ICodeRepository {
  create(input: TCreateInput): Promise<Code>;
  findById(id: string): Promise<Code | null>;
  findByUserId(userId: string): Promise<Code | null>;
  /**
   * Incrementa as tentativas somente se ainda estiverem abaixo de maxAttempts
   * (operação atômica). Retorna false se o limite já foi atingido.
   */
  incrementAttempts(id: string, maxAttempts: number): Promise<boolean>;
  deleteAll(userId: string): Promise<void>;
  /** Apaga os códigos expirados e retorna quantos foram apagados. */
  deleteExpired(): Promise<number>;
}
