import { ForbiddenError } from '#shared/domain/errors/AppError.js';
import { TRequest } from '#shared/infra/http/HttpServer.js';

export class UserPolicy {
  public static create(request: TRequest): boolean {
    return true;
  }

  public static update(request: TRequest, userId: string): boolean {
    const authUser = request.auth?.user;
    if (authUser?.id === userId) return true;
    throw new ForbiddenError('Forbidden');
  }

  public static changePassword(request: TRequest, userId: string): boolean {
    const authUser = request.auth?.user;
    if (authUser?.id === userId) return true;
    throw new ForbiddenError('Forbidden');
  }

  public static delete(request: TRequest, userId: string): boolean {
    const authUser = request.auth?.user;
    if (authUser?.id === userId) return true;
    throw new ForbiddenError('Forbidden');
  }
}
