import { TReply, TRequest } from '#shared/infra/http/HttpServer.js';

import { Email } from '#shared/domain/value-objects/Email.js';
import { NotFoundError } from '#shared/domain/errors/AppError.js';
import { Cellphone } from '#modules/users/domain/value-objects/Cellphone.js';
import { Zipcode } from '#modules/users/domain/value-objects/Zipcode.js';
import { Password } from '#modules/users/domain/value-objects/Password.js';

import { UserCreateInputDTO } from '#modules/users/application/dtos/UserCreateInputDTO.js';
import { UserCreateUseCase } from '#modules/users/application/use-cases/UserCreateUseCase.js';
import { UserUpdateUseCase } from '#modules/users/application/use-cases/UserUpdateUseCase.js';
import { UserDeleteUseCase } from '#modules/users/application/use-cases/UserDeleteUseCase.js';
import { UserEmailVerifyUseCase } from '#modules/users/application/use-cases/UserEmailVerifyUseCase.js';
import { UserFindByIdUseCase } from '#modules/users/application/use-cases/UserFindByIdUseCase.js';
import { UserChangePasswordUseCase } from '#modules/users/application/use-cases/UserChangePasswordUseCase.js';

import { IAuthApi, RefreshTokenCookie } from '#modules/auth/index.js';

import { UserResource } from '#modules/users/infra/http/presenters/UserResource.js';
import { UserPolicy } from '#modules/users/infra/http/policies/UserPolicy.js';
import {
  TUserCreateBody,
  TUserUpdateBody,
  TUserIdParams,
  TUserEmailVerifySendCodeBody,
  TUserEmailVerifyBody,
  TUserPasswordResetBody,
} from '#modules/users/infra/http/schemas/UserSchemas.js';

type TUserControllerDeps = {
  auth: Pick<IAuthApi, 'sendSecurityCode' | 'sendSecurityCodeInBackground'>;
  refreshTokenCookie: RefreshTokenCookie;
  userCreate: UserCreateUseCase;
  userUpdate: UserUpdateUseCase;
  userDelete: UserDeleteUseCase;
  userFindById: UserFindByIdUseCase;
  userEmailVerify: UserEmailVerifyUseCase;
  userChangePassword: UserChangePasswordUseCase;
};

export class UserController {
  private refreshTokenCookie: RefreshTokenCookie;

  constructor(private readonly deps: TUserControllerDeps) {
    this.refreshTokenCookie = deps.refreshTokenCookie;
  }

  public me = async (request: TRequest, reply: TReply) => {
    const authUser = request.auth?.user;
    if (!authUser) throw new NotFoundError('User not found.');
    const user = await this.deps.userFindById.execute(authUser.id);
    if (!user) throw new NotFoundError('User not found.');
    const userResource = new UserResource();
    reply.send({
      user: userResource.single(user),
    });
  };

  public create = async (
    request: TRequest<{ Body: TUserCreateBody }>,
    reply: TReply,
  ) => {
    UserPolicy.create(request);
    const { body } = request;
    const input: UserCreateInputDTO = {
      name: body.name,
      email: new Email(body.email),
      cellphone: new Cellphone(body.cellphone),
      zipcode: new Zipcode(body.zipcode),
      state: body.state,
      city: body.city,
      district: body.district,
      address: body.address,
      username: body.username,
      password: new Password(body.password),
    };
    const user = await this.deps.userCreate.execute(input);
    await this.deps.auth.sendSecurityCode(user.email, 'email_verification');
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
    // Mesma resposta, exista o e-mail ou não (evita enumeração de usuários).
    await this.deps.auth.sendSecurityCodeInBackground(
      email,
      'email_verification',
    );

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

  public passwordReset = async (
    request: TRequest<{ Body: TUserPasswordResetBody }>,
    reply: TReply,
  ) => {
    const password = new Password(request.body.password);
    await this.deps.userChangePassword.execute(request.auth!.user!.id, password);
    reply.send({ success: true });
  };
}
