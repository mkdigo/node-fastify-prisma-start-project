import { TReply, TRequest } from '#shared/infra/http/HttpServer.js';

import { Email } from '#shared/domain/value-objects/Email.js';
import { Cellphone } from '#modules/users/domain/value-objects/Cellphone.js';
import { Zipcode } from '#modules/users/domain/value-objects/Zipcode.js';
import { Password } from '#modules/users/domain/value-objects/Password.js';

import { UserCreateUseCase } from '#modules/users/application/use-cases/UserCreateUseCase.js';
import { UserUpdateUseCase } from '#modules/users/application/use-cases/UserUpdateUseCase.js';
import { UserDeleteUseCase } from '#modules/users/application/use-cases/UserDeleteUseCase.js';
import { UserEmailVerifyUseCase } from '#modules/users/application/use-cases/UserEmailVerifyUseCase.js';
import { UserCreateSecurityCodeUseCase } from '#modules/auth/application/use-cases/UserCreateSecurityCodeUseCase.js';

import { VerificationCodeMail } from '#modules/auth/infra/mail/VerificationCodeMail.js';

import { UserResource } from '#modules/users/infra/http/presenters/UserResource.js';
import { UserPolicy } from '#modules/users/infra/http/policies/UserPolicy.js';
import { RefreshTokenCookie } from '#modules/auth/infra/http/cookies/RefreshTokenCookie.js';
import {
  TUserCreateBody,
  TUserUpdateBody,
  TUserIdParams,
  TUserEmailVerifySendCodeBody,
  TUserEmailVerifyBody,
} from '#modules/users/infra/http/schemas/UserSchemas.js';

type TUserControllerDeps = {
  refreshTokenCookie: RefreshTokenCookie;
  verificationCodeMail: VerificationCodeMail;
  userCreate: UserCreateUseCase;
  userUpdate: UserUpdateUseCase;
  userDelete: UserDeleteUseCase;
  userCreateSecurityCode: UserCreateSecurityCodeUseCase;
  userEmailVerify: UserEmailVerifyUseCase;
};

export class UserController {
  private refreshTokenCookie: RefreshTokenCookie;

  constructor(private readonly deps: TUserControllerDeps) {
    this.refreshTokenCookie = deps.refreshTokenCookie;
  }

  public create = async (
    request: TRequest<{ Body: TUserCreateBody }>,
    reply: TReply,
  ) => {
    UserPolicy.create(request);
    const input = {
      ...request.body,
      email: new Email(request.body.email),
      cellphone: new Cellphone(request.body.cellphone),
      zipcode: new Zipcode(request.body.zipcode),
      password: new Password(request.body.password),
    };
    const user = await this.deps.userCreate.execute(input);
    // O usuário acabou de ser criado, então o resultado nunca é null aqui.
    const result = await this.deps.userCreateSecurityCode.execute({
      email: user.email,
      type: 'email_verification',
    });
    if (result) {
      await this.deps.verificationCodeMail.send({
        email: user.email,
        code: result.code,
        subject: 'Verifique seu e-mail',
      });
    }
    const userResource = new UserResource();
    reply.code(201).send({ user: userResource.single(user) });
  };

  public update = async (
    request: TRequest<{ Params: TUserIdParams; Body: TUserUpdateBody }>,
    reply: TReply,
  ) => {
    const userId: string = request.params.userId;
    UserPolicy.update(request, userId);
    const input = {
      name: request.body.name,
      cellphone: request.body.cellphone
        ? new Cellphone(request.body.cellphone)
        : undefined,
      zipcode: request.body.zipcode
        ? new Zipcode(request.body.zipcode)
        : undefined,
      state: request.body.state,
      city: request.body.city,
      district: request.body.district,
      address: request.body.address,
      username: request.body.username,
    };

    const user = await this.deps.userUpdate.execute(userId, input);
    const userResource = new UserResource();
    reply.send({ user: userResource.single(user) });
  };

  public delete = async (
    request: TRequest<{ Params: TUserIdParams }>,
    reply: TReply,
  ) => {
    const userId: string = request.params.userId;
    UserPolicy.delete(request, userId);
    await this.deps.userDelete.execute(userId);
    reply.send({ success: true });
  };

  public emailVerifySendCode = async (
    request: TRequest<{ Body: TUserEmailVerifySendCodeBody }>,
    reply: TReply,
  ) => {
    const email = new Email(request.body.email);
    const result = await this.deps.userCreateSecurityCode.execute({
      email,
      type: 'email_verification',
    });

    // Mesma resposta, exista o e-mail ou não (evita enumeração de usuários).
    if (result) {
      this.deps.verificationCodeMail.sendInBackground({
        email: result.user.email,
        code: result.code,
        subject: 'Verifique seu e-mail',
      });
    }

    reply.send({ success: true });
  };

  public emailVerify = async (
    request: TRequest<{ Body: TUserEmailVerifyBody }>,
    reply: TReply,
  ) => {
    const input = {
      email: new Email(request.body.email),
      code: request.body.code,
    };
    const { token, refreshToken } = await this.deps.userEmailVerify.execute(input);
    this.refreshTokenCookie.set(reply, refreshToken.content);
    reply.send({ token: token.content });
  };
}
