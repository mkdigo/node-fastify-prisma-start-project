import z from 'zod';
import { UserFields } from './UserFields.js';

export type TUserPasswordResetBody = z.infer<
  typeof UserSchemas.passwordReset.schema.body
>;
export type TUserCreateBody = z.infer<typeof UserSchemas.create.schema.body>;
export type TUserIdParams = z.infer<typeof UserSchemas.update.schema.params>;
export type TUserUpdateBody = z.infer<typeof UserSchemas.update.schema.body>;
export type TUserEmailVerifySendCodeBody = z.infer<
  typeof UserSchemas.emailVerifySendCode.schema.body
>;
export type TUserEmailVerifyBody = z.infer<
  typeof UserSchemas.emailVerify.schema.body
>;

export const userSchema = z.object({
  id: z.string(),
  name: z.string(),
  email: z.email(),
  cellphone: z.string(),
  zipcode: z.string(),
  state: z.string(),
  city: z.string(),
  district: z.string(),
  address: z.string(),
  username: z.string(),
  created_at: z.iso.datetime(),
  updated_at: z.iso.datetime(),
});

export class UserSchemas {
  public static passwordReset = {
    schema: {
      summary: 'Redefinir a senha.',
      description:
        'Para redefinir a senha é necessário um token específico para isso.',
      tags: ['Autentication'],
      security: [{ bearerAuth: [] }],
      body: z.object({
        password: UserFields.newPassword(),
      }),
      response: {
        200: z.object({ success: z.literal(true) }).describe('Successful'),
      },
    },
  };

  public static create = {
    schema: {
      summary: 'Registrar um novo usuários.',
      description: 'Qualquer pessoa pode criar uma nova conta',
      tags: ['Users'],
      body: z.object({
        name: UserFields.text(100).min(3),
        email: UserFields.email(),
        cellphone: UserFields.text(20).describe('Formato: (11) 91234-1234'),
        zipcode: UserFields.text(20).describe('Formato: 12345-123'),
        state: UserFields.text(50),
        city: UserFields.text(100),
        district: UserFields.text(100),
        address: UserFields.text(200),
        username: UserFields.username(),
        password: UserFields.newPassword(),
      }),
      response: {
        201: z
          .object({
            user: userSchema,
          })
          .describe('Successful'),
      },
    },
  };

  public static update = {
    schema: {
      summary: 'Alterar os dados de um usuário.',
      description: 'Somente o próprio usuário pode fazer isso.',
      tags: ['Users'],
      security: [{ bearerAuth: [] }],
      params: z.object({
        userId: z.uuid(),
      }),
      body: z.object({
        name: UserFields.text(100).min(3).optional(),
        cellphone: UserFields.text(20)
          .optional()
          .describe('Formato: (11) 91234-1234'),
        zipcode: UserFields.text(20).optional().describe('Formato: 12345-123'),
        state: UserFields.text(50).optional(),
        city: UserFields.text(100).optional(),
        district: UserFields.text(100).optional(),
        address: UserFields.text(200).optional(),
        username: UserFields.username().optional(),
      }),
      response: {
        200: z
          .object({
            user: userSchema,
          })
          .describe('Successful'),
      },
    },
  };

  public static delete = {
    schema: {
      summary: 'Excluir um usuário permanentemente.',
      description: 'Somente o próprio usuário pode fazer isso.',
      tags: ['Users'],
      security: [{ bearerAuth: [] }],
      params: z.object({
        userId: z.uuid(),
      }),
      response: {
        200: z.object({ success: z.literal(true) }).describe('Successful'),
      },
    },
  };

  public static emailVerifySendCode = {
    schema: {
      summary: 'Enviar código de segurança para verifição do e-mail.',
      description:
        'Envia para o e-mail do usuário um código de 6 digitos válido por 10 minutos ou 5 tentativas',
      tags: ['Users'],
      body: z.object({
        email: UserFields.email(),
      }),
      response: {
        200: z.object({ success: z.literal(true) }).describe('Successful'),
      },
    },
  };

  public static emailVerify = {
    schema: {
      summary: 'Verifição do e-mail',
      description: 'Envie o código recebido no e-mail para a verificação.',
      tags: ['Users'],
      body: z.object({
        email: UserFields.email(),
        code: UserFields.code(),
      }),
      response: {
        200: z
          .object({
            token: z.string(),
          })
          .describe('Successful'),
      },
    },
  };

  public static me = {
    schema: {
      summary: 'Dados do usuário',
      description: 'Retorna os dados do usuário autenticado',
      tags: ['Autentication'],
      security: [{ bearerAuth: [] }],
      response: {
        200: z
          .object({
            user: userSchema,
          })
          .describe('Successful'),
      },
    },
  };
}
