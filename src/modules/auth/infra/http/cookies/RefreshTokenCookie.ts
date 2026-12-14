import { TReply, TRequest } from '#shared/infra/http/HttpServer.js';
import { TokenPolicy } from '#modules/auth/domain/policies/TokenPolicy.js';

/**
 * Centraliza o nome, as opções e o acesso ao cookie do refresh token.
 * O cookie armazena somente o JWT: o id do token é extraído do JWT
 * assinado no servidor, impedindo que o cliente o adultere.
 */
export class RefreshTokenCookie {
  private readonly name = 'refreshToken';
  private readonly path = '/tokens/refresh';
  private readonly maxAge = TokenPolicy.REFRESH_TOKEN_SECONDS;

  public get(request: TRequest): string | undefined {
    return request.cookies?.refreshToken;
  }

  public set(reply: TReply, refreshToken: string): void {
    reply.setCookie(this.name, refreshToken, {
      path: this.path,
      secure: true, // Só envia via HTTPS
      httpOnly: true, // Impede acesso via JavaScript (Proteção XSS)
      sameSite: 'strict', // Proteção contra CSRF
      maxAge: this.maxAge,
    });
  }

  public clear(reply: TReply): void {
    reply.clearCookie(this.name, { path: this.path });
  }
}
