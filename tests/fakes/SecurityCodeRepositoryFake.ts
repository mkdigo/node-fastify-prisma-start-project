import { SecurityCode } from '#modules/auth/domain/entities/SecurityCode.js';
import {
  ISecurityCodeRepository,
  TCreateInput,
} from '#modules/auth/domain/repositories/ISecurityCodeRepository.js';

export class SecurityCodeRepositoryFake implements ISecurityCodeRepository {
  private codes: SecurityCode[] = [];

  async create(input: TCreateInput): Promise<SecurityCode> {
    await this.deleteAll(input.user_id);
    const code = SecurityCode.create(input);
    this.codes.push(code);
    return code;
  }

  async findById(id: string): Promise<SecurityCode | null> {
    const foundCode = this.codes.find((code) => code.id === id);
    return foundCode ? new SecurityCode({ ...foundCode }) : null;
  }

  async findByUserId(userId: string): Promise<SecurityCode | null> {
    const foundCode = this.codes.find((code) => code.user_id === userId);
    return foundCode ? new SecurityCode({ ...foundCode }) : null;
  }

  async incrementAttempts(id: string, maxAttempts: number): Promise<boolean> {
    const foundCode = this.codes.find((code) => code.id === id);
    if (!foundCode || foundCode.attempts >= maxAttempts) return false;
    const updated = new SecurityCode({ ...foundCode, attempts: foundCode.attempts + 1 });
    this.codes = this.codes.map((code) => (code.id === id ? updated : code));
    return true;
  }

  /** Só para testes: guarda um código já montado (ex.: expirado). */
  public add(code: SecurityCode): void {
    this.codes.push(code);
  }

  async deleteAll(userId: string): Promise<void> {
    this.codes = this.codes.filter((code) => code.user_id !== userId);
  }

  async deleteExpired(): Promise<number> {
    const now = Math.round(Date.now() / 1000);
    const total = this.codes.length;
    this.codes = this.codes.filter((code) => code.expires_in >= now);
    return total - this.codes.length;
  }
}
