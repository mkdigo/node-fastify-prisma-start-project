import { TCodeType } from '#modules/auth/domain/entities/SecurityCode.js';
import { ITokenRepository } from '#modules/auth/domain/repositories/ITokenRepository.js';
import { SessionTokensDTO } from '#modules/auth/application/dtos/SessionTokensDTO.js';
import { SessionTokenIssuer } from '#modules/auth/application/services/SessionTokenIssuer.js';
import { SecurityCodeSender } from '#modules/auth/application/services/SecurityCodeSender.js';
import { SecurityCodeVerifier } from '#modules/auth/application/services/SecurityCodeVerifier.js';
import { Email } from '#shared/domain/value-objects/Email.js';

/** O que o módulo auth oferece aos outros módulos. */
export interface IAuthApi {
  /** Abre uma sessão: um access e um refresh token. */
  openSession(userId: string): Promise<SessionTokensDTO>;
  revokeAllSessions(userId: string): Promise<void>;
  /** Cria e envia um código, esperando o e-mail. Ignora e-mail inexistente. */
  sendSecurityCode(email: Email, type: TCodeType): Promise<void>;
  /** Como sendSecurityCode, sem esperar o SMTP (rotas públicas). */
  sendSecurityCodeInBackground(email: Email, type: TCodeType): Promise<void>;
  /** Confere e consome o código; lança AuthenticationError em qualquer falha. */
  verifySecurityCode(userId: string, code: string, type: TCodeType): Promise<void>;
}

type TAuthApiDeps = {
  sessionTokenIssuer: SessionTokenIssuer;
  tokenRepository: ITokenRepository;
  securityCodeSender: SecurityCodeSender;
  securityCodeVerifier: SecurityCodeVerifier;
};

export class AuthApi implements IAuthApi {
  constructor(private readonly deps: TAuthApiDeps) {}

  public openSession(userId: string): Promise<SessionTokensDTO> {
    return this.deps.sessionTokenIssuer.issue(userId);
  }

  public revokeAllSessions(userId: string): Promise<void> {
    return this.deps.tokenRepository.banAll(userId);
  }

  public sendSecurityCode(email: Email, type: TCodeType): Promise<void> {
    return this.deps.securityCodeSender.send(email, type);
  }

  public sendSecurityCodeInBackground(
    email: Email,
    type: TCodeType,
  ): Promise<void> {
    return this.deps.securityCodeSender.sendInBackground(email, type);
  }

  public verifySecurityCode(
    userId: string,
    code: string,
    type: TCodeType,
  ): Promise<void> {
    return this.deps.securityCodeVerifier.verify(userId, code, type);
  }
}
