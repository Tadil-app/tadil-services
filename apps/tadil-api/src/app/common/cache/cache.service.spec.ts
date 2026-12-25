const redisState = {
  store: new Map<string, string>(),
};

const redisMock = {
  on: jest.fn(),
  incr: jest.fn(async (key: string) => {
    const next = Number(redisState.store.get(key) ?? '0') + 1;
    redisState.store.set(key, String(next));
    return next;
  }),
  quit: jest.fn(async () => 'OK'),
};

jest.mock('ioredis', () => jest.fn().mockImplementation(() => redisMock));

import { CacheService } from './cache.service';

describe('admin CacheService', () => {
  const originalRedisUrl = process.env.REDIS_URL;

  beforeEach(() => {
    redisState.store.clear();
    process.env.REDIS_URL = 'redis://localhost:6379';
  });

  afterAll(() => {
    if (originalRedisUrl === undefined) delete process.env.REDIS_URL;
    else process.env.REDIS_URL = originalRedisUrl;
  });

  it('bumps catalog, coverage, and settings versions together', async () => {
    const cache = new CacheService();
    await cache.bumpAll();
    expect(redisState.store.get('ver:catalog')).toBe('1');
    expect(redisState.store.get('ver:coverage')).toBe('1');
    expect(redisState.store.get('ver:settings')).toBe('1');
  });

  it('does nothing when REDIS_URL is missing', async () => {
    delete process.env.REDIS_URL;
    const cache = new CacheService();
    await expect(cache.bumpAll()).resolves.toBeUndefined();
    expect(redisMock.incr).not.toHaveBeenCalled();
  });
});
