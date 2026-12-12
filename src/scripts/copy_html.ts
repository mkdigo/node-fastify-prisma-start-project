import fs from 'fs';
import path from 'path';

const files = fs.globSync('src/**/*.html');

for (const file of files) {
  const target = path.join('dist', path.relative('src', file));
  fs.mkdirSync(path.dirname(target), { recursive: true });
  fs.copyFileSync(file, target);
}

console.info(`${files.length} arquivo(s) .html copiado(s) para dist.`);
