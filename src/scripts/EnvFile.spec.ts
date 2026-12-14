import fs from 'fs';
import os from 'os';
import path from 'path';
import { EnvFile } from './EnvFile.js';

describe('EnvFile', () => {
  let dir: string;
  let file: string;
  const read = () => fs.readFileSync(file, 'utf-8');

  beforeEach(() => {
    dir = fs.mkdtempSync(path.join(os.tmpdir(), 'envfile-'));
    file = path.join(dir, '.env');
  });

  afterEach(() => {
    fs.rmSync(dir, { recursive: true, force: true });
  });

  it('should create the file when it does not exist', () => {
    new EnvFile(file).set('APP_SECRET', 'abc').save();
    expect(read()).toBe('APP_SECRET=abc');
  });

  it('should replace only the line of the key', () => {
    fs.writeFileSync(file, 'OLD_APP_SECRET=keep\nAPP_SECRET=old\nOTHER=1');
    new EnvFile(file).set('APP_SECRET', 'new').save();
    expect(read()).toBe('OLD_APP_SECRET=keep\nAPP_SECRET=new\nOTHER=1');
  });

  it('should append a missing key', () => {
    fs.writeFileSync(file, 'OTHER=1');
    new EnvFile(file).set('JWT_SECRET', 'x').save();
    expect(read()).toBe('OTHER=1\nJWT_SECRET=x');
  });

  it('should keep a "$" in the value as text', () => {
    fs.writeFileSync(file, 'KEY=old');
    new EnvFile(file).set('KEY', 'a$&b').save();
    expect(read()).toBe('KEY=a$&b');
  });

  it('should only fill an empty or missing key with setIfEmpty', () => {
    fs.writeFileSync(file, 'JWT_ISSUER=kept\nJWT_AUDIENCE=');
    new EnvFile(file)
      .setIfEmpty('JWT_ISSUER', 'new')
      .setIfEmpty('JWT_AUDIENCE', 'aud')
      .setIfEmpty('APP_NAME', 'app')
      .save();
    expect(read()).toBe('JWT_ISSUER=kept\nJWT_AUDIENCE=aud\nAPP_NAME=app');
  });

  it('should generate a 128-character hexadecimal secret', () => {
    expect(EnvFile.randomSecret()).toMatch(/^[0-9a-f]{128}$/);
  });
});
