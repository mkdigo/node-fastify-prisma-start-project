import { randomUUID } from 'crypto';
import jwt from 'jsonwebtoken';
import { env } from '#/env.js';
import { JWTTokenManager } from './JWTTokenManager.js';
import { TPayload } from '#domain/auth/ITokenManager.js';

describe('JWTToken', () => {
  it('should be able to create a token', () => {
    const payload: TPayload = {
      userId: randomUUID(),
      sessionId: randomUUID(),
      type: 'access',
    };
    const jwtToken = new JWTTokenManager();
    const token = jwtToken.create(payload);
    expect(token).toBeDefined();
    const decoded = jwtToken.verify(token.content);
    expect(decoded).toMatchObject(payload);
  });

  it('should return expiresAt matching the token exp', () => {
    const jwtToken = new JWTTokenManager();
    const token = jwtToken.create(
      { userId: randomUUID(), sessionId: randomUUID(), type: 'refresh' },
      { expiresIn: '7days' },
    );
    const decoded = jwtToken.verify(token.content);
    expect(token.expiresAt.getTime()).toBe(decoded.exp * 1000);
  });

  it('should not expose the library error message for an invalid token', () => {
    const jwtToken = new JWTTokenManager();
    const token = jwtToken.create({
      userId: randomUUID(),
      sessionId: randomUUID(),
      type: 'access',
    });
    const tampered = token.content.slice(0, -2) + 'xx';

    for (const invalid of [tampered, 'not-a-jwt']) {
      expect(() => jwtToken.verify(invalid)).toThrow(
        expect.objectContaining({ code: 401, message: 'Invalid token' }),
      );
    }
  });

  describe('should reject a token signed with the right secret but', () => {
    const payload = {
      userId: randomUUID(),
      sessionId: randomUUID(),
      type: 'access',
      id: randomUUID(),
    };
    const valid = {
      issuer: env.JWT_ISSUER,
      audience: env.JWT_AUDIENCE,
    };
    const cases: [string, jwt.SignOptions][] = [
      ['another algorithm (HS512)', { ...valid, algorithm: 'HS512' }],
      ['another issuer', { ...valid, issuer: 'another-system' }],
      ['another audience', { ...valid, audience: 'another-api' }],
      ['no issuer and audience', {}],
    ];

    it.each(cases)('%s', (_, options) => {
      const token = jwt.sign(payload, env.JWT_SECRET, options);
      expect(() => new JWTTokenManager().verify(token)).toThrow(
        expect.objectContaining({ code: 401, message: 'Invalid token' }),
      );
    });

    it('accepts it with the expected algorithm, issuer and audience', () => {
      const token = jwt.sign(payload, env.JWT_SECRET, {
        ...valid,
        algorithm: 'HS256',
      });
      expect(new JWTTokenManager().verify(token)).toMatchObject(payload);
    });
  });

  it('should report an expired token as "Token expired"', () => {
    const jwtToken = new JWTTokenManager();
    const token = jwtToken.create(
      { userId: randomUUID(), sessionId: randomUUID(), type: 'access' },
      { expiresIn: '-1s' },
    );
    expect(() => jwtToken.verify(token.content)).toThrow(
      expect.objectContaining({ code: 401, message: 'Token expired' }),
    );
  });
});
