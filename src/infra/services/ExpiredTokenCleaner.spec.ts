import { jest } from '@jest/globals';
import { randomUUID } from 'crypto';
import { TokenRepositoryFake } from '#infra/database/repositories/fake/TokenRepositoryFake.js';
import { ExpiredTokenCleaner } from './ExpiredTokenCleaner.js';

const createToken = (repository: TokenRepositoryFake, expiresAt: Date) =>
  repository.create({
    id: randomUUID(),
    user_id: randomUUID(),
    session_id: randomUUID(),
    expires_at: expiresAt,
  });

describe('ExpiredTokenCleaner', () => {
  it('should delete only the expired tokens', async () => {
    const repository = new TokenRepositoryFake();
    const expired = await createToken(repository, new Date(Date.now() - 1000));
    const valid = await createToken(repository, new Date(Date.now() + 60_000));
    await repository.banSession(expired.session_id);
    await repository.banSession(valid.session_id);

    const deleted = await new ExpiredTokenCleaner(repository).clean();

    expect(deleted).toBe(1);
    expect(await repository.findById(expired.id)).toBeNull();
    expect(await repository.findById(valid.id)).not.toBeNull();
  });

  it('should log the error and not throw when the cleanup fails', async () => {
    const repository = new TokenRepositoryFake();
    const error = new Error('database unavailable');
    repository.deleteExpired = async () => {
      throw error;
    };
    const logger = { error: jest.fn(async () => {}) };

    await expect(new ExpiredTokenCleaner(repository, logger).clean()).resolves.toBe(0);
    expect(logger.error).toHaveBeenCalledWith(error, {
      endpoint: 'ExpiredTokenCleaner',
    });
  });

  it('should clean on start and stop the timer', async () => {
    const repository = new TokenRepositoryFake();
    const deleteExpired = jest.spyOn(repository, 'deleteExpired');
    const cleaner = new ExpiredTokenCleaner(repository);

    cleaner.start();
    cleaner.start();
    cleaner.stop();

    expect(deleteExpired).toHaveBeenCalledTimes(1);
  });
});
