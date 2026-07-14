import { Code } from './Code.js';

describe('Code', () => {
  it('should be able to compare two codes', () => {
    const code = Code.create({
      code: 'ABCDEF',
      type: 'password_reset',
      user_id: 'asdf',
    });
    expect(code.compare('ABCDEF')).toBe(true);
    expect(code.compare('ABCDEFA')).toBe(false);
  });
});
