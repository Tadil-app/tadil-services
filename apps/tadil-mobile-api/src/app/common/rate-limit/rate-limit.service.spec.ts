const redisState = {
  store: new Map<string, { count: number; ttl: number }>(),
  fail: false,
};

const redisMock = {
  on: jest.fn(),
  eval: jest.fn(async (_script: string, _n: number, key: string, windowSec: string) => {
    if (redisState.fail) throw new Error('redis down');
    const current = redisState.store.get(key) ?? { count: 0, ttl: Number(windowSec) };
    current.count += 1;
    redisState.store.set(key, current);
    return [current.count, current.ttl];
  }),
  quit: jest.fn(async () => 'OK'),
};

jest.mock('ioredis', () => jest.fn().mockImplementation(() => redisMock));

import { RateLimitService } from './rate-limit.service';

describe('RateLimitService', () => {
  const originalRedisUrl = process.env.REDIS_URL;
  const originalDisabled = process.env.RATE_LIMIT_DISABLED;

  beforeEach(() => {
    redisState.store.clear();
    redisState.fail = false;
    delete process.env.RATE_LIMIT_DISABLED;
  });

  afterAll(() => {
    if (originalRedisUrl === undefined) delete process.env.REDIS_URL;
    else process.env.REDIS_URL = originalRedisUrl;
    if (originalDisabled === undefined) delete process.env.RATE_LIMIT_DISABLED;
    else process.env.RATE_LIMIT_DISABLED = originalDisabled;
  });

  it('allows requests up to the limit and then rejects', async () => {
    delete process.env.REDIS_URL;
    const service = new RateLimitService();
    const rule = { name: 'login-ip', id: '1.1.1.1', limit: 2, windowSec: 60 };

    expect((await service.consume([rule])).allowed).toBe(true);
    expect((await service.consume([rule])).allowed).toBe(true);
    const blocked = await service.consume([rule]);
    expect(blocked.allowed).toBe(false);
    expect(blocked.remaining).toBe(0);
    expect(blocked.retryAfterSec).toBeGreaterThan(0);
    await service.onModuleDestroy();
  });

  it('uses Redis counters when REDIS_URL is set', async () => {
    process.env.REDIS_URL = 'redis://localhost:6379';
    const service = new RateLimitService();
    const rule = { name: 'global-ip', id: '1.1.1.1', limit: 1, windowSec: 60 };

    expect((await service.consume([rule])).allowed).toBe(true);
    expect((await service.consume([rule])).allowed).toBe(false);
    expect(redisMock.eval).toHaveBeenCalled();
    await service.onModuleDestroy();
  });

  it('falls back to memory when Redis fails', async () => {
    process.env.REDIS_URL = 'redis://localhost:6379';
    redisState.fail = true;
    const service = new RateLimitService();
    const rule = { name: 'global-ip', id: '9.9.9.9', limit: 1, windowSec: 60 };

    expect((await service.consume([rule])).allowed).toBe(true);
    expect((await service.consume([rule])).allowed).toBe(false);
    await service.onModuleDestroy();
  });
});
