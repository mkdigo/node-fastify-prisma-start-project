import { Token } from './Token.js';
import { TokenPolicy } from '../policies/TokenPolicy.js';

describe('Token', () => {
  const token = (isBanned = false) =>
    new Token({
      id: 'token-id',
      user_id: 'user-id',
      session_id: 'session-id',
      is_banned: isBanned,
      expires_at: new Date(),
    });

  it('should tell when it was revoked', () => {
    expect(token().isRevoked()).toBe(false);
    expect(token(true).isRevoked()).toBe(true);
  });

  it('should only belong to its own user and session', () => {
    expect(token().belongsTo('user-id', 'session-id')).toBe(true);
    expect(token().belongsTo('other-user', 'session-id')).toBe(false);
    expect(token().belongsTo('user-id', 'other-session')).toBe(false);
  });
});

describe('TokenPolicy', () => {
  it('should keep the current validities', () => {
    expect(TokenPolicy.REFRESH_TOKEN_DAYS).toBe(7);
    expect(TokenPolicy.REFRESH_TOKEN_SECONDS).toBe(604800);
    expect(TokenPolicy.PASSWORD_RESET_TOKEN_MINUTES).toBe(10);
  });
});
