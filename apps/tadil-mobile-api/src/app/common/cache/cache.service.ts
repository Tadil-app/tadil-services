import { Injectable, Logger, OnModuleDestroy } from '@nestjs/common';
import Redis from 'ioredis';
import {
  CACHE_NS,
  type CacheNamespace,
  versionKey,
} from './cache.keys';

@Injectable()
export class CacheService implements OnModuleDestroy {
  private readonly logger = new Logger(CacheService.name);
  private readonly redis: Redis | null;

  constructor() {
    const url = process.env.REDIS_URL;
    this.redis = url
      ? new Redis(url, {
          maxRetriesPerRequest: 1,
          enableReadyCheck: true,
          lazyConnect: false,
        })
      : null;
    this.redis?.on('error', (error) => {
      this.logger.warn(`Redis error: ${error.message}`);
    });
  }

  async onModuleDestroy() {
    if (this.redis) await this.redis.quit();
  }

  async wrap<T>(key: string, ttlSeconds: number, loader: () => Promise<T>): Promise<T> {
    const cached = await this.getJson<T>(key);
    if (cached !== undefined) return cached;
    const value = await loader();
    await this.setJson(key, value, ttlSeconds);
    return value;
  }

  async wrapVersioned<T>(
    ns: CacheNamespace,
    key: string,
    ttlSeconds: number,
    loader: () => Promise<T>
  ): Promise<T> {
    const version = await this.version(ns);
    return this.wrap(`${ns}:v${version}:${key}`, ttlSeconds, loader);
  }

  async bump(ns: CacheNamespace): Promise<void> {
    if (!this.redis) return;
    try {
      await this.redis.incr(versionKey(ns));
    } catch (error) {
      this.logger.warn(
        `Redis bump failed: ${error instanceof Error ? error.message : error}`
      );
    }
  }

  async bumpAll(): Promise<void> {
    await Promise.all([
      this.bump(CACHE_NS.catalog),
      this.bump(CACHE_NS.coverage),
      this.bump(CACHE_NS.settings),
    ]);
  }

  private async version(ns: CacheNamespace): Promise<string> {
    if (!this.redis) return '0';
    try {
      return (await this.redis.get(versionKey(ns))) ?? '0';
    } catch {
      return '0';
    }
  }

  private async getJson<T>(key: string): Promise<T | undefined> {
    if (!this.redis) return undefined;
    try {
      const raw = await this.redis.get(key);
      return raw ? (JSON.parse(raw) as T) : undefined;
    } catch (error) {
      this.logger.warn(
        `Redis get failed: ${error instanceof Error ? error.message : error}`
      );
      return undefined;
    }
  }

  private async setJson(key: string, value: unknown, ttlSeconds: number): Promise<void> {
    if (!this.redis) return;
    try {
      await this.redis.set(key, JSON.stringify(value), 'EX', ttlSeconds);
    } catch (error) {
      this.logger.warn(
        `Redis set failed: ${error instanceof Error ? error.message : error}`
      );
    }
  }
}
