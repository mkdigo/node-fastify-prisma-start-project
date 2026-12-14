import fs from 'fs';
import path from 'path';
import { EnvFile } from './EnvFile.js';

const getProjectName = (): string => {
  const packagePath = path.resolve(process.cwd(), 'package.json');
  return JSON.parse(fs.readFileSync(packagePath, 'utf-8')).name;
};

try {
  const projectName = getProjectName();
  new EnvFile()
    .set('JWT_SECRET', EnvFile.randomSecret())
    .set('JWT_EXPIRES_IN', '1h')
    // Issuer e audience só são preenchidos quando vazios: trocá-los
    // invalidaria todos os tokens já emitidos.
    .setIfEmpty('JWT_ISSUER', projectName)
    .setIfEmpty('JWT_AUDIENCE', `${projectName}:api`)
    .save();
  console.info(
    '\x1b[32m%s\x1b[0m',
    'JWT_SECRET successfully created in the .env file.',
  );
} catch (erro: any) {
  console.error('❌ Error manipulating the .env file:', erro.message);
}
