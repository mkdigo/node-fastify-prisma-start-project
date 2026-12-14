import { Code } from '#modules/auth/domain/entities/Code.js';
import {
  ICodeRepository,
  TCreateInput,
} from '#modules/auth/domain/repositories/ICodeRepository.js';

export class CodeRepositoryFake implements ICodeRepository {
  private codes: Code[] = [];

  async create(input: TCreateInput): Promise<Code> {
    await this.deleteAll(input.user_id);
    const code = Code.create(input);
    this.codes.push(code);
    return code;
  }

  async findById(id: string): Promise<Code | null> {
    const foundCode = this.codes.find((code) => code.id === id);
    return foundCode ? new Code({ ...foundCode }) : null;
  }

  async findByUserId(userId: string): Promise<Code | null> {
    const foundCode = this.codes.find((code) => code.user_id === userId);
    return foundCode ? new Code({ ...foundCode }) : null;
  }

  async incrementAttempts(id: string, maxAttempts: number): Promise<boolean> {
    const foundCode = this.codes.find((code) => code.id === id);
    if (!foundCode || foundCode.attempts >= maxAttempts) return false;
    foundCode.attempts += 1;
    return true;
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
