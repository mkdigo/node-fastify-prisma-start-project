import { randomUUID } from 'crypto';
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
