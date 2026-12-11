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
});
