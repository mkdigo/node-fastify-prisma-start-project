import { createDefaultPreset, pathsToModuleNameMapper } from 'ts-jest';
import JSON5 from 'json5';
import fs from 'fs';
import path from 'node:path';
import dotenv from 'dotenv';

dotenv.config({ path: './.env' });
const tsJestTransformCfg = createDefaultPreset().transform;

const tsconfigRaw = fs.readFileSync(path.resolve('./tsconfig.json'), 'utf-8');
const tsconfig = JSON5.parse(tsconfigRaw);

/** @type {import("jest").Config} **/
export default {
  // 1. Usa o preset do ts-jest preparado para ESM nativo
  preset: 'ts-jest/presets/default-esm',
  testEnvironment: 'node',
  // 2. Avisa ao Jest para tratar arquivos .ts como ES Modules
  extensionsToTreatAsEsm: ['.ts'],
  transform: {
    // Configura o ts-jest para compilar os arquivos usando ESM
    '^.+\\.ts$': [
      'ts-jest',
      {
        useESM: true,
      },
    ],
  },
  // 3. Resolve o problema da extensão ".js" nos arquivos ".ts"
  // E também mapeia os Subpath Imports (#domain, #app, #infra) automaticamente do seu tsconfig
  moduleNameMapper: {
    // Corrige os imports locais terminados em .js substituindo internamente por .ts
    '^(\\.{1,2}/.*)\\.js$': '$1',
    // Importa dinamicamente os aliases definidos no tsconfig.json
    ...pathsToModuleNameMapper(tsconfig.compilerOptions.paths, {
      prefix: '<rootDir>/',
      useESM: true,
    }),
  },
};
