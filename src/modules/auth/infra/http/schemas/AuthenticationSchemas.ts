import z from 'zod';
import { Fields } from '#shared/infra/http/schemas/Fields.js';
import { ErrorResponses } from '#shared/infra/http/schemas/ErrorResponses.js';

export type TUserLoginBody = z.infer<
  typeof AuthenticationSchemas.userLoginSchema.schema.body
>;

export type TUserPasswordResetCodeBody = z.infer<
  typeof AuthenticationSchemas.userPasswordResetCodeSchema.schema.body
>;

export type TUserPasswordResetTokenBody = z.infer<
  typeof AuthenticationSchemas.userPasswordResetTokenSchema.schema.body
>;

export class AuthenticationSchemas {
  public static userLoginSchema = {
    schema: {
      summary: 'Autenticação do usuário',
      description:
        'Devolve o token de acesso (validade definida por JWT_EXPIRES_IN) e grava o refresh token num cookie.',
      tags: ['Authentication'],
      body: z.object({
        username: z.string().trim().toLowerCase().max(128),
        password: z.string().max(128),
      }),
      response: {
        ...ErrorResponses.of(400, 401, 422, 429),
        200: z
          .object({
            token: z.string(),
          })
          .describe('Successful authentication'),
      },
    },
  };

  public static userRefreshTokenSchema = {
    schema: {
      summary: 'Refresh Token',
      description:
        'Gera um novo token de acesso e um novo refresh token, usando o refresh token do cookie. Cada refresh token só pode ser usado uma vez.',
      tags: ['Authentication'],
      response: {
        ...ErrorResponses.of(401),
        200: z
          .object({
            token: z.string(),
          })
          .describe('Successful authentication'),
      },
    },
  };

  public static userPasswordResetCodeSchema = {
    schema: {
      summary: 'Código de verificação para redefinir a senha.',
      description:
        'Envia para o e-mail do usuário um código alfanumérico de 6 caracteres, válido por 10 minutos e 5 tentativas. A resposta é a mesma exista o e-mail ou não.',
      tags: ['Authentication'],
      body: z.object({
        email: Fields.email(),
      }),
      response: {
        ...ErrorResponses.of(400, 429),
        200: z.object({ success: z.literal(true) }).describe('Successful'),
      },
    },
  };

  public static userPasswordResetTokenSchema = {
    schema: {
      summary: 'Token para redefinir a senha.',
      description:
        'Recebe um token válido somente para redefinição de senha. Validade de 10 minutos',
      tags: ['Authentication'],
      body: z.object({
        email: Fields.email(),
        code: Fields.code(),
      }),
      response: {
        ...ErrorResponses.of(400, 401, 429),
        200: z
          .object({
            token: z.string(),
          })
          .describe('Successful'),
      },
    },
  };

  public static logout = {
    schema: {
      summary: 'Logout',
      description: 'Revoga o token de acesso e o refresh token da sessão atual.',
      tags: ['Authentication'],
      security: [{ bearerAuth: [] }],
      response: {
        ...ErrorResponses.of(401),
        200: z.object({ success: z.literal(true) }).describe('Successful'),
      },
    },
  };

  public static logoutAllDevices = {
    schema: {
      summary: 'Logout em todos dispositivos',
      description: 'Revoga todas as sessões do usuário.',
      tags: ['Authentication'],
      security: [{ bearerAuth: [] }],
      response: {
        ...ErrorResponses.of(401),
        200: z.object({ success: z.literal(true) }).describe('Successful'),
      },
    },
  };
}
