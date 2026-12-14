import { Token } from '#modules/auth/domain/entities/Token.js';

export type TTokenCreateInput = {
  id: string;
  user_id: string;
  session_id: string;
  expires_at: Date;
};

export interface ITokenRepository {
  create(input: TTokenCreateInput): Promise<Token>;
  findById(id: string): Promise<Token | null>;
  /**
   * Bane o token somente se ele ainda não estiver banido (operação atômica).
   * Retorna true se este chamador consumiu o token, false se já estava banido.
   */
  consume(id: string): Promise<boolean>;
  /** Bane todos os tokens (access e refresh) de uma sessão. */
  banSession(sessionId: string): Promise<void>;
  banAll(userId: string): Promise<void>;
  /** Apaga os tokens expirados e retorna quantos foram apagados. */
  deleteExpired(): Promise<number>;
}
