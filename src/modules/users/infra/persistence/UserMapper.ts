import type { User as UserRow } from '#shared/infra/database/prisma/generated/client.js';
import { User } from '#modules/users/domain/entities/User.js';
import { Email } from '#shared/domain/value-objects/Email.js';
import { Cellphone } from '#modules/users/domain/value-objects/Cellphone.js';
import { Zipcode } from '#modules/users/domain/value-objects/Zipcode.js';

/**
 * Linha do banco <-> User. Os campos são listados um a um: um campo novo na
 * entidade só vai para o banco (ou vem dele) se alguém decidir aqui.
 */
export class UserMapper {
  public static toDomain(row: UserRow): User {
    return new User({
      id: row.id,
      name: row.name,
      email: new Email(row.email),
      cellphone: new Cellphone(row.cellphone),
      zipcode: new Zipcode(row.zipcode),
      state: row.state,
      city: row.city,
      district: row.district,
      address: row.address,
      username: row.username,
      password: row.password,
      email_verified_at: row.email_verified_at,
      created_at: row.created_at,
      updated_at: row.updated_at,
    });
  }

  public static toPersistence(user: User): UserRow {
    return {
      id: user.id,
      name: user.name,
      email: user.email.address,
      cellphone: user.cellphone.value,
      zipcode: user.zipcode.value,
      state: user.state,
      city: user.city,
      district: user.district,
      address: user.address,
      username: user.username,
      password: user.password,
      email_verified_at: user.email_verified_at,
      created_at: user.created_at,
      updated_at: user.updated_at,
    };
  }
}
