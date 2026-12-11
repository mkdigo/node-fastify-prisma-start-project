import { RandomCode } from './RandomCode.js';

describe('RandomCode', () => {
  it('should be able to generate a random alphanimeric code', () => {
    const randomCode = new RandomCode();
    const code = randomCode.alphanumeric(10);
    expect(code.length).toBe(10);
  });

  it('should use all 36 characters with a uniform distribution', () => {
    const randomCode = new RandomCode();
    const counts = new Map<string, number>();
    const total = 36 * 2000;
    const code = randomCode.alphanumeric(total);
    for (const char of code) counts.set(char, (counts.get(char) ?? 0) + 1);

    expect(code).toMatch(/^[A-Z0-9]+$/);
    expect(counts.size).toBe(36);
    // Esperado: 2000 por caractere. Com "byte % 36", A-D ficariam perto de
    // 2286 (8/256) e os demais perto de 2000 (7/256).
    for (const count of counts.values()) {
      expect(count).toBeGreaterThan(1750);
      expect(count).toBeLessThan(2250);
    }
  });

  it('should be able to generate a random numeric code', () => {
    const randomCode = new RandomCode();
    const code = randomCode.number(8);
    expect(code.length).toBe(8);
  });
});
