/**
 * Validades dos tokens da sessão. O token de acesso usa o JWT_EXPIRES_IN do
 * .env; os demais ficam aqui, num só lugar.
 */
export class TokenPolicy {
  /** Refresh token e cookie que o guarda. */
  public static readonly REFRESH_TOKEN_DAYS = 7;
  /** Token de redefinição de senha: sessão própria e curta. */
  public static readonly PASSWORD_RESET_TOKEN_MINUTES = 10;

  public static readonly REFRESH_TOKEN_SECONDS =
    TokenPolicy.REFRESH_TOKEN_DAYS * 24 * 60 * 60;
}
