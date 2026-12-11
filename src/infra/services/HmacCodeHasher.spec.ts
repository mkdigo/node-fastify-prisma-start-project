import { createHash } from 'crypto';
import { HmacCodeHasher } from './HmacCodeHasher.js';

describe('HmacCodeHasher', () => {
  const hasher = new HmacCodeHasher('s'.repeat(32));

  it('should be deterministic and ignore case and surrounding spaces', () => {
    expect(hasher.hash('AB12CD')).toBe(hasher.hash('AB12CD'));
    expect(hasher.hash(' ab12cd ')).toBe(hasher.hash('AB12CD'));
  });

  it('should produce different hashes for different codes', () => {
    expect(hasher.hash('AB12CD')).not.toBe(hasher.hash('AB12CE'));
  });

  it('should depend on the secret, unlike a plain SHA-256', () => {
    const other = new HmacCodeHasher('t'.repeat(32));
    const plainSha256 = createHash('sha256').update('AB12CD').digest('hex');
    expect(hasher.hash('AB12CD')).not.toBe(other.hash('AB12CD'));
    expect(hasher.hash('AB12CD')).not.toBe(plainSha256);
    expect(hasher.hash('AB12CD')).not.toContain('AB12CD');
  });
});
