// API pública do módulo auth: outros módulos importam só daqui.
export type { IAuthApi } from './AuthApi.js';
export type { SessionTokensDTO } from './application/dtos/SessionTokensDTO.js';
export type { TCodeType } from './domain/entities/SecurityCode.js';
// O middleware protege também as rotas privadas dos outros módulos.
export type { AuthMiddleware } from './infra/http/middlewares/AuthMiddleware.js';
// O cookie do refresh token é usado também pela rota de verificação de e-mail.
export { RefreshTokenCookie } from './infra/http/cookies/RefreshTokenCookie.js';
export { AuthModule } from './AuthModule.js';
