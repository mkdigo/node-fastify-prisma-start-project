import { SecurityCode, TCodeType } from '#modules/auth/domain/entities/SecurityCode.js';

export type TCreateInput = {
  user_id: string;
  code: string;
  type: TCodeType;
};

export interface ISecurityCodeRepository {
  create(input: TCreateInput): Promise<SecurityCode>;
  findById(id: string): Promise<SecurityCode | null>;
  findByUserId(userId: string): Promise<SecurityCode | null>;
  /**
   * Incrementa as tentativas somente se ainda estiverem abaixo de maxAttempts
   * (operação atômica). Retorna false se o limite já foi atingido.
   */
  incrementAttempts(id: string, maxAttempts: number): Promise<boolean>;
  deleteAll(userId: string): Promise<void>;
  /** Apaga os códigos expirados e retorna quantos foram apagados. */
  deleteExpired(): Promise<number>;
}
