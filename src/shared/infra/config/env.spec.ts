import { env } from './env.js';

describe('env', () => {
  it('should be frozen', () => {
    expect(Object.isFrozen(env)).toBe(true);
    expect(() => {
      (env as { NODE_ENV: string }).NODE_ENV = 'production';
    }).toThrow(TypeError);
  });
});
