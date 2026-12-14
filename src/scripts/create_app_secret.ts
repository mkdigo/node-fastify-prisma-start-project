import { EnvFile } from './EnvFile.js';

try {
  new EnvFile().set('APP_SECRET', EnvFile.randomSecret()).save();
  console.info(
    '\x1b[32m%s\x1b[0m',
    'APP_SECRET successfully created in the .env file.',
  );
} catch (erro: any) {
  console.error('❌ Error manipulating the .env file:', erro.message);
}
