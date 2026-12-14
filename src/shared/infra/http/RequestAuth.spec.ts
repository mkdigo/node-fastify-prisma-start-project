import type { FastifyRequest } from 'fastify';
import { RequestAuth } from './RequestAuth.js';

describe('RequestAuth', () => {
  const auth = { tokenId: 't', sessionId: 's', user: { id: 'u' } };

  it('should return the identity filled by the middleware', () => {
    expect(RequestAuth.require({ auth } as FastifyRequest)).toBe(auth);
  });

  it.each([null, undefined])('should reject with 401 when auth is %s', (value) => {
    expect(() => RequestAuth.require({ auth: value } as FastifyRequest)).toThrow(
      expect.objectContaining({ name: 'AuthenticationError', message: 'Unauthorized' }),
    );
  });
});
