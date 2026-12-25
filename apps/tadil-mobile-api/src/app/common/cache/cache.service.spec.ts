const redisState = {
  store: new Map<string, string>(),
  fail: false,
};

const redisMock = {
  on: jest.fn(),
  get: jest.fn(async (key: string) => {
    if (redisState.fail) throw new Error('redis down');
    return redisState.store.get(key) ?? null;
  }),
  set: jest.fn(async (key: string, value: string) => {
    if (redisState.fail) throw new Error('redis down');
    redisState.store.set(key, value);
    return 'OK';
  }),
  incr: jest.fn(async (key: string) => {
    if (redisState.fail) throw new Error('redis down');
    const next = Number(redisState.store.get(key) ?? '0') + 1;
    redisState.store.set(key, String(next));
    return next;
  }),
  quit: jest.fn(async () => 'OK'),
};

jest.mock('ioredis', () => jest.fn().mockImplementation(() => redisMock));

import { CacheService } from './cache.service';
import { CACHE_NS } from './cache.keys';

describe('CacheService', () => {
  const originalRedisUrl = process.env.REDIS_URL;

  beforeEach(() => {
    redisState.store.clear();
    redisState.fail = false;
    process.env.REDIS_URL = 'redis://localhost:6379';
  });

  afterAll(() => {
    if (originalRedisUrl === undefined) delete process.env.REDIS_URL;
    else process.env.REDIS_URL = originalRedisUrl;
  });

  it('loads once and reuses the cached JSON', async () => {
    const cache = new CacheService();
    const loader = jest.fn().mockResolvedValue([{ id: '1' }]);

    await expect(cache.wrap('catalog:models', 60, loader)).resolves.toEqual([{ id: '1' }]);
    await expect(cache.wrap('catalog:models', 60, loader)).resolves.toEqual([{ id: '1' }]);
    expect(loader).toHaveBeenCalledTimes(1);
  });

  it('misses after the namespace version is bumped', async () => {
    const cache = new CacheService();
    const loader = jest
      .fn()
      .mockResolvedValueOnce(['v1'])
      .mockResolvedValueOnce(['v2']);

    await expect(
      cache.wrapVersioned(CACHE_NS.catalog, 'models:all', 60, loader)
    ).resolves.toEqual(['v1']);
    await cache.bump(CACHE_NS.catalog);
    await expect(
      cache.wrapVersioned(CACHE_NS.catalog, 'models:all', 60, loader)
    ).resolves.toEqual(['v2']);
    expect(loader).toHaveBeenCalledTimes(2);
  });

  it('fails open when REDIS_URL is missing', async () => {
    delete process.env.REDIS_URL;
    const cache = new CacheService();
    const loader = jest.fn().mockResolvedValue(['fresh']);

    await expect(cache.wrap('catalog:models', 60, loader)).resolves.toEqual(['fresh']);
    await expect(cache.wrap('catalog:models', 60, loader)).resolves.toEqual(['fresh']);
    expect(loader).toHaveBeenCalledTimes(2);
  });

  it('fails open when Redis throws', async () => {
    const cache = new CacheService();
    redisState.fail = true;
    const loader = jest.fn().mockResolvedValue(['fresh']);

    await expect(
      cache.wrapVersioned(CACHE_NS.coverage, 'cities', 30, loader)
    ).resolves.toEqual(['fresh']);
    expect(loader).toHaveBeenCalledTimes(1);
  });
});
