import { TReply, TRequest } from '#shared/infra/http/HttpServer.js';

/**
 * Centraliza o nome, as opções e o acesso ao cookie do refresh token.
 * O cookie armazena somente o JWT: o id do token é extraído do JWT
 * assinado no servidor, impedindo que o cliente o adultere.
 */
export class RefreshTokenCookie {
  private readonly name = 'refreshToken';
  private readonly path = '/tokens/refresh';
  private readonly maxAge = 60 * 60 * 24 * 7; // 7 dias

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
