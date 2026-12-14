import { randomUUID } from 'crypto';
import jwt from 'jsonwebtoken';
import { env } from '#shared/infra/config/env.js';
import { JWTTokenManager } from './JWTTokenManager.js';
import { TPayload } from '#modules/auth/application/ports/ITokenManager.js';

describe('JWTToken', () => {
  it('should be able to create a token', () => {
    const payload: TPayload = {
      userId: randomUUID(),
      sessionId: randomUUID(),
      type: 'access',
    };
    const jwtToken = new JWTTokenManager(env);
    const token = jwtToken.create(payload);
    expect(token).toBeDefined();
    const decoded = jwtToken.verify(token.content);
    expect(decoded).toMatchObject(payload);
  });

  it('should return expiresAt matching the token exp', () => {
    const jwtToken = new JWTTokenManager(env);
    const token = jwtToken.create(
      { userId: randomUUID(), sessionId: randomUUID(), type: 'refresh' },
      { expiresIn: '7days' },
    );
    const decoded = jwtToken.verify(token.content);
    expect(token.expiresAt.getTime()).toBe(decoded.exp * 1000);
  });

  it('should not expose the library error message for an invalid token', () => {
    const jwtToken = new JWTTokenManager(env);
    const token = jwtToken.create({
      userId: randomUUID(),
      sessionId: randomUUID(),
      type: 'access',
    });
    const tampered = token.content.slice(0, -2) + 'xx';

    for (const invalid of [tampered, 'not-a-jwt']) {
      expect(() => jwtToken.verify(invalid)).toThrow(
        expect.objectContaining({ name: 'AuthenticationError', message: 'Invalid token' }),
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
      expect(() => new JWTTokenManager(env).verify(token)).toThrow(
        expect.objectContaining({ name: 'AuthenticationError', message: 'Invalid token' }),
      );
    });

    it('accepts it with the expected algorithm, issuer and audience', () => {
      const token = jwt.sign(payload, env.JWT_SECRET, {
        ...valid,
        algorithm: 'HS256',
        expiresIn: '1m',
      });
      expect(new JWTTokenManager(env).verify(token)).toMatchObject(payload);
    });

    it('no exp (it would never expire)', () => {
      const token = jwt.sign(payload, env.JWT_SECRET, {
        ...valid,
        algorithm: 'HS256',
      });
      expect(() => new JWTTokenManager(env).verify(token)).toThrow(
        expect.objectContaining({ name: 'AuthenticationError', message: 'Invalid token' }),
      );
    });

    const { id, userId, sessionId } = payload;
    const payloads: [string, string | object][] = [
      ['no id', { userId, sessionId, type: 'access' }],
      ['no userId', { id, sessionId, type: 'access' }],
      ['no sessionId', { id, userId, type: 'refresh' }],
      ['an empty userId', { ...payload, userId: '' }],
      ['a userId that is not a string', { ...payload, userId: 1 }],
      ['an unknown type', { ...payload, type: 'admin' }],
      ['no type', { id, userId, sessionId }],
      ['a string payload', 'just-a-string'],
    ];

    it.each(payloads)('%s', (_, content) => {
      const options: jwt.SignOptions =
        typeof content === 'string'
          ? { algorithm: 'HS256' }
          : { ...valid, algorithm: 'HS256', expiresIn: '1m' };
      const token = jwt.sign(content, env.JWT_SECRET, options);
      expect(() => new JWTTokenManager(env).verify(token)).toThrow(
        expect.objectContaining({ name: 'AuthenticationError', message: 'Invalid token' }),
      );
    });
  });

  it('should report an expired token as "Token expired"', () => {
    const jwtToken = new JWTTokenManager(env);
    const token = jwtToken.create(
      { userId: randomUUID(), sessionId: randomUUID(), type: 'access' },
      { expiresIn: '-1s' },
    );
    expect(() => jwtToken.verify(token.content)).toThrow(
      expect.objectContaining({ name: 'AuthenticationError', message: 'Token expired' }),
    );
  });
});
