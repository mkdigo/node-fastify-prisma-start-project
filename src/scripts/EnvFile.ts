import fs from 'fs';
import crypto from 'crypto';
import path from 'path';

/** Lê o .env, altera chaves e grava de volta. Usado pelos scripts de segredo. */
export class EnvFile {
  private content: string;

  constructor(private readonly filePath = path.resolve(process.cwd(), '.env')) {
    this.content = fs.existsSync(filePath)
      ? fs.readFileSync(filePath, 'utf-8')
      : '';
  }

  /** 64 bytes aleatórios em hexadecimal (128 caracteres). */
  public static randomSecret(): string {
    return crypto.randomBytes(64).toString('hex');
  }

  /** Troca o valor da chave ou a acrescenta no fim. */
  public set(key: string, value: string): this {
    const line = `${key}=${value}`;
    const regex = this.keyRegex(key);
    // Função no replace: um "$" no valor não é tratado como padrão.
    this.content = regex.test(this.content)
      ? this.content.replace(regex, () => line)
      : this.append(line);
    return this;
  }

  /** Só preenche se a chave não existir ou estiver vazia. */
  public setIfEmpty(key: string, value: string): this {
    const match = this.content.match(this.keyRegex(key));
    if (match && match[1].trim()) return this;
    return this.set(key, value);
  }

  public save(): void {
    fs.writeFileSync(this.filePath, this.content);
  }

  /** Só a linha que começa com a chave (OLD_APP_SECRET não é APP_SECRET). */
  private keyRegex(key: string): RegExp {
    return new RegExp(`^${key}=(.*)$`, 'm');
  }

  private append(line: string): string {
    return this.content ? `${this.content}\n${line}` : line;
  }
}
