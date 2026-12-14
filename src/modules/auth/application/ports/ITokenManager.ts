/**
 * access: autentica as rotas privadas (curta duração).
 * refresh: serve somente para obter um novo par de tokens.
 * password-reset: serve somente para redefinir a senha.
 */
export const TOKEN_TYPES = ['access', 'refresh', 'password-reset'] as const;
export type TTokenType = (typeof TOKEN_TYPES)[number];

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

// Unidade obrigatória: sem ela o jsonwebtoken lê a string em milissegundos.
export type TDuration = `${number}${'s' | 'm' | 'h' | 'd' | 'days'}`;

export type TTokenCreateOptions = {
  expiresIn?: TDuration;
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
