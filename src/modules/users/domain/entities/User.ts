import { Cellphone } from '#modules/users/domain/value-objects/Cellphone.js';
import { Email } from '#shared/domain/value-objects/Email.js';
import { Zipcode } from '#modules/users/domain/value-objects/Zipcode.js';
import { randomUUID } from 'crypto';

type TConstructorInput = {
  id: string;
  name: string;
  email: Email;
  cellphone: Cellphone;
  zipcode: Zipcode;
  state: string;
  city: string;
  district: string;
  address: string;
  username: string;
  password: string;
  email_verified_at: Date | null;
  created_at: Date;
  updated_at: Date;
};

export type TUserProfileInput = {
  name?: string;
  cellphone?: Cellphone;
  zipcode?: Zipcode;
  state?: string;
  city?: string;
  district?: string;
  address?: string;
  username?: string;
};

type TCreateInput = {
  name: string;
  email: Email;
  cellphone: Cellphone;
  zipcode: Zipcode;
  state: string;
  city: string;
  district: string;
  address: string;
  username: string;
  passwordHash: string;
};

/**
 * Usuário cadastrado. Imutável: os métodos devolvem uma instância nova.
 * Senha e verificação de e-mail são gravadas pelo repositório campo a campo
 * (changePassword, emailVerify), nunca regravando o usuário inteiro: uma
 * edição de perfil concorrente não pode desfazer uma troca de senha.
 */
export class User {
  public readonly id: string;
  public readonly name: string;
  public readonly email: Email;
  public readonly cellphone: Cellphone;
  public readonly zipcode: Zipcode;
  public readonly state: string;
  public readonly city: string;
  public readonly district: string;
  public readonly address: string;
  public readonly username: string;
  /** Hash da senha (IPasswordHasher), nunca a senha em texto. */
  public readonly password: string;
  public readonly email_verified_at: Date | null;
  public readonly created_at: Date;
  public readonly updated_at: Date;

  constructor(input: TConstructorInput) {
    this.id = input.id;
    this.name = input.name;
    this.email = input.email;
    this.cellphone = input.cellphone;
    this.zipcode = input.zipcode;
    this.state = input.state;
    this.city = input.city;
    this.district = input.district;
    this.address = input.address;
    this.username = input.username;
    this.password = input.password;
    this.email_verified_at = input.email_verified_at;
    this.created_at = input.created_at;
    this.updated_at = input.updated_at;
  }

  public static create(input: TCreateInput): User {
    const uuid = randomUUID();
    const now = new Date();
    return new User({
      id: uuid,
      name: input.name,
      email: input.email,
      cellphone: input.cellphone,
      zipcode: input.zipcode,
      state: input.state,
      city: input.city,
      district: input.district,
      address: input.address,
      username: input.username,
      password: input.passwordHash,
      email_verified_at: null,
      created_at: now,
      updated_at: now,
    });
  }

  public isEmailVerified(): boolean {
    return Boolean(this.email_verified_at);
  }

  /** Aplica só os campos informados (valores vazios são ignorados). */
  public updateProfile(input: TUserProfileInput, now = new Date()): User {
    return new User({
      ...this,
      name: input.name || this.name,
      cellphone: input.cellphone || this.cellphone,
      zipcode: input.zipcode || this.zipcode,
      state: input.state || this.state,
      city: input.city || this.city,
      district: input.district || this.district,
      address: input.address || this.address,
      username: input.username || this.username,
      updated_at: now,
    });
  }
}
