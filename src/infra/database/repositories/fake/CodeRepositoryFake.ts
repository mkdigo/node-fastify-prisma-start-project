import { Code } from '#/domain/entities/Code.js';
import {
  ICodeRepository,
  TCreateInput,
} from '#/domain/repositories/ICodeRepository.js';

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
}
