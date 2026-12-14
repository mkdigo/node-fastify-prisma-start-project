import { jest } from '@jest/globals';
import { randomUUID } from 'crypto';
import { TokenRepositoryFake } from '#tests/fakes/TokenRepositoryFake.js';
import { SecurityCodeRepositoryFake } from '#tests/fakes/SecurityCodeRepositoryFake.js';
import { SecurityCode } from '#modules/auth/domain/entities/SecurityCode.js';
import { ExpiredDataCleaner } from './ExpiredDataCleaner.js';
import { LoggerFake } from '#tests/fakes/LoggerFake.js';

const createToken = (repository: TokenRepositoryFake, expiresAt: Date) =>
  repository.create({
    id: randomUUID(),
    user_id: randomUUID(),
    session_id: randomUUID(),
    expires_at: expiresAt,
  });

const createCode = async (repository: SecurityCodeRepositoryFake, expiresAt: number) => {
  const code = new SecurityCode({
    id: randomUUID(),
    user_id: randomUUID(),
    code: 'hash',
    type: 'email_verification',
    expires_at: expiresAt,
    attempts: 0,
  });
  repository.add(code);
  return code;
};

const nowInSeconds = () => Math.round(Date.now() / 1000);

describe('ExpiredDataCleaner', () => {
  it('should delete only the expired tokens', async () => {
    const repository = new TokenRepositoryFake();
    const expired = await createToken(repository, new Date(Date.now() - 1000));
    const valid = await createToken(repository, new Date(Date.now() + 60_000));
    await repository.banSession(expired.session_id);
    await repository.banSession(valid.session_id);

    const deleted = await new ExpiredDataCleaner(
      [{ name: 'tokens', repository }],
      new LoggerFake(),
    ).clean();

    expect(deleted).toEqual({ tokens: 1 });
    expect(await repository.findById(expired.id)).toBeNull();
    expect(await repository.findById(valid.id)).not.toBeNull();
  });

  it('should delete only the expired codes', async () => {
    const repository = new SecurityCodeRepositoryFake();
    const expired = await createCode(repository, nowInSeconds() - 1);
    const valid = await createCode(repository, nowInSeconds() + 60);

    const deleted = await new ExpiredDataCleaner(
      [{ name: 'codes', repository }],
      new LoggerFake(),
    ).clean();

    expect(deleted).toEqual({ codes: 1 });
    expect(await repository.findById(expired.id)).toBeNull();
    expect(await repository.findById(valid.id)).not.toBeNull();
  });

  it('should keep cleaning the other targets when one fails', async () => {
    const tokenRepository = new TokenRepositoryFake();
    const codeRepository = new SecurityCodeRepositoryFake();
    await createCode(codeRepository, nowInSeconds() - 1);
    const error = new Error('database unavailable');
    tokenRepository.deleteExpired = async () => {
      throw error;
    };
    const logger = { error: jest.fn(async () => {}) };

    const deleted = await new ExpiredDataCleaner(
      [
        { name: 'tokens', repository: tokenRepository },
        { name: 'codes', repository: codeRepository },
      ],
      logger,
    ).clean();

    expect(deleted).toEqual({ tokens: 0, codes: 1 });
    expect(logger.error).toHaveBeenCalledWith(error, {
      endpoint: 'ExpiredDataCleaner:tokens',
    });
  });

  it('should clean on start and stop the timer', async () => {
    const repository = new TokenRepositoryFake();
    const deleteExpired = jest.spyOn(repository, 'deleteExpired');
    const cleaner = new ExpiredDataCleaner(
      [{ name: 'tokens', repository }],
      new LoggerFake(),
    );

    cleaner.start();
    cleaner.start();
    cleaner.stop();

    expect(deleteExpired).toHaveBeenCalledTimes(1);
  });
});
