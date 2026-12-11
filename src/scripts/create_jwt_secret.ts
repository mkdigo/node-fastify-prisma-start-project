import fs from 'fs';
import crypto from 'crypto';
import path from 'path';

function createJwtSecret() {
  const secretKey = crypto.randomBytes(64).toString('hex');
  const jwtSecretLine = `JWT_SECRET=${secretKey}`;
  const jwtExpiresInLine = 'JWT_EXPIRES_IN=1h';
  const envPath = path.resolve(process.cwd(), `.env`);

  let content = fs.existsSync(envPath)
    ? fs.readFileSync(envPath, 'utf-8')
    : '';
  const jwtSecretRegex = new RegExp('JWT_SECRET(.+)?');
  const jwtExpiresInRegex = new RegExp('JWT_EXPIRES_IN(.+)?');

  if (jwtSecretRegex.test(content)) {
    content = content.replace(jwtSecretRegex, jwtSecretLine);
  } else {
    content = `${content}\n${jwtSecretLine}`;
  }

  if (jwtExpiresInRegex.test(content)) {
    content = content.replace(jwtExpiresInRegex, jwtExpiresInLine);
  } else {
    content = `${content}\n${jwtExpiresInLine}`;
  }

  // Issuer e audience só são preenchidos quando vazios: trocá-los
  // invalidaria todos os tokens já emitidos.
  const projectName = getProjectName();
  content = setIfEmpty(content, 'JWT_ISSUER', projectName);
  content = setIfEmpty(content, 'JWT_AUDIENCE', `${projectName}:api`);

  fs.writeFileSync(envPath, content);
}

function getProjectName(): string {
  const packagePath = path.resolve(process.cwd(), 'package.json');
  const { name } = JSON.parse(fs.readFileSync(packagePath, 'utf-8'));
  return name;
}

function setIfEmpty(content: string, key: string, value: string): string {
  const regex = new RegExp(`^${key}=(.*)$`, 'm');
  const match = content.match(regex);
  if (!match) return `${content}\n${key}=${value}`;
  if (match[1].trim()) return content;
  return content.replace(regex, `${key}=${value}`);
}

try {
  createJwtSecret();
  console.info(
    '\x1b[32m%s\x1b[0m',
    'JWT_SECRET successfully created in the .env file.',
  );
} catch (erro: any) {
  console.error('❌ Error manipulating the .env file:', erro.message);
}
