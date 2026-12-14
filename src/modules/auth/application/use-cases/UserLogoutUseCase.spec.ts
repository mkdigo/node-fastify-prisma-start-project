import { randomUUID } from 'crypto';
import { TokenRepositoryFake } from '#tests/fakes/TokenRepositoryFake.js';
import { UserLogoutUseCase } from './UserLogoutUseCase.js';
import { UserLogoutAllDevicesUseCase } from './UserLogoutAllDevicesUseCase.js';

describe('Logout', () => {
  const setup = async () => {
    const tokenRepository = new TokenRepositoryFake();
    const userId = randomUUID();
    const [session, otherSession] = [randomUUID(), randomUUID()];
    const create = (sessionId: string) =>
      tokenRepository.create({
        id: randomUUID(),
        user_id: userId,
        session_id: sessionId,
        expires_at: new Date(Date.now() + 60_000),
      });
    const tokens = {
      access: await create(session),
      refresh: await create(session),
      other: await create(otherSession),
    };
    const isRevoked = async (id: string) =>
      (await tokenRepository.findById(id))?.isRevoked();
    return { tokenRepository, userId, session, tokens, isRevoked };
  };

  it('should revoke the whole current session, and only it', async () => {
    const { tokenRepository, session, tokens, isRevoked } = await setup();
    await new UserLogoutUseCase(tokenRepository).execute(session);

    expect(await isRevoked(tokens.access.id)).toBe(true);
    expect(await isRevoked(tokens.refresh.id)).toBe(true);
    expect(await isRevoked(tokens.other.id)).toBe(false);
  });

  it('should revoke every session on logout from all devices', async () => {
    const { tokenRepository, userId, tokens, isRevoked } = await setup();
    await new UserLogoutAllDevicesUseCase(tokenRepository).execute(userId);

    expect(await isRevoked(tokens.access.id)).toBe(true);
    expect(await isRevoked(tokens.other.id)).toBe(true);
  });
});
