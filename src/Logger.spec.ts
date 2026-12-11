import { jest } from '@jest/globals';
import * as fs from 'fs/promises';
import * as os from 'os';
import * as path from 'path';
import { Logger } from './Logger.js';
import { Exception } from './Exception.js';

describe('Logger', () => {
  let dir: string;
  const today = () => new Date().toISOString().split('T')[0];
  const read = () => fs.readFile(path.join(dir, `${today()}.log`), 'utf-8');
  const daysAgo = (days: number) =>
    new Date(Date.now() - days * 24 * 60 * 60 * 1000)
      .toISOString()
      .split('T')[0];

  beforeEach(async () => {
    dir = await fs.mkdtemp(path.join(os.tmpdir(), 'logger-spec-'));
    jest.spyOn(console, 'log').mockImplementation(() => {});
    jest.spyOn(console, 'error').mockImplementation(() => {});
  });

  afterEach(async () => {
    jest.restoreAllMocks();
    await fs.rm(dir, { recursive: true, force: true });
  });

  it('should write a warning in a single line, without stack', async () => {
    await new Logger(dir).warn(new Error('Body is not valid JSON'), {
      ip: '10.0.0.1',
      endpoint: '/login',
    });
    const content = await read();
    expect(content.trimEnd().split('\n')).toHaveLength(1);
    expect(content).toContain(
      '[WARN] [IP: 10.0.0.1] [User: N/A] [Endpoint: /login] Body is not valid JSON',
    );
    expect(content).not.toContain('Stack');
  });

  it('should truncate long warnings', async () => {
    await new Logger(dir).warn(new Exception({ message: 'x'.repeat(5000) }));
    const [line] = (await read()).trimEnd().split('\n');
    expect(line.length).toBeLessThan(Logger.WARN_MAX_LENGTH + 50);
    expect(line.endsWith('...')).toBe(true);
  });

  it('should not let a line break in client data forge a new log line', async () => {
    const forged = 'x\n[2026-01-01 00:00:00] [ERROR] [User: admin] forged';
    const logger = new Logger(dir);
    await logger.warn(new Exception({ message: forged }), {
      endpoint: `/login?${forged}`,
    });
    await logger.error(new Error(forged), { endpoint: forged });

    const lines = (await read()).trimEnd().split('\n');
    const entries = lines.filter((line) => line.startsWith('['));
    expect(entries).toHaveLength(2);
    expect(lines.every((line) => !line.startsWith('[2026-01-01'))).toBe(true);
  });

  it('should keep the stack frames of errors', async () => {
    await new Logger(dir).error(new Error('boom'));
    const content = await read();
    expect(content).toContain('[ERROR] boom\nStack:\n');
    expect(content).toMatch(/\n\s+at /);
  });

  it('should delete log files older than the retention period', async () => {
    const old = `${daysAgo(Logger.RETENTION_DAYS + 1)}.log`;
    const recent = `${daysAgo(Logger.RETENTION_DAYS - 1)}.log`;
    const other = 'notes.txt';
    for (const file of [old, recent, other])
      await fs.writeFile(path.join(dir, file), 'x');

    await new Logger(dir).warn('first write of the day');

    const files = await fs.readdir(dir);
    expect(files).not.toContain(old);
    expect(files).toEqual(expect.arrayContaining([recent, other]));
  });
});
