import { StringValue } from 'ms';

/**
 * access: autentica as rotas privadas (curta duração).
 * refresh: serve somente para obter um novo par de tokens.
 * password-reset: serve somente para redefinir a senha.
 */
export type TTokenType = 'access' | 'refresh' | 'password-reset';

type TUserPayload = {
  userId: string;
  sessionId: string;
  type: TTokenType;
};

export type TPayload = TUserPayload;
export type TDecoded = TUserPayload & {
  id: string;
  exp: number;
  iat: number;
};

export type TTokenCreateOptions = {
  expiresIn?: StringValue;
};

export type TTokenCreateOutput = {
  id: string;
  content: string;
  expiresAt: Date;
};

export interface ITokenManager {
  create(payload: TPayload, options?: TTokenCreateOptions): TTokenCreateOutput;
  verify(token: string): TDecoded;
}
