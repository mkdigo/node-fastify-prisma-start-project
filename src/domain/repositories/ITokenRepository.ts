import { Token } from '#domain/entities/Token.js';

export type TTokenCreateInput = {
  id: string;
  user_id: string;
};

export interface ITokenRepository {
  create(input: TTokenCreateInput): Promise<Token>;
  findById(id: string): Promise<Token | null>;
  ban(id: string): Promise<void>;
  /**
   * Bane o token somente se ele ainda não estiver banido (operação atômica).
   * Retorna true se este chamador consumiu o token, false se já estava banido.
   */
  consume(id: string): Promise<boolean>;
  banAll(userId: string): Promise<void>;
}
