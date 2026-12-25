import { Injectable, Logger, OnModuleDestroy } from '@nestjs/common';
import Redis from 'ioredis';
import { CACHE_NS, versionKey } from './cache.keys';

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
        })
      : null;
    this.redis?.on('error', (error) => {
      this.logger.warn(`Redis error: ${error.message}`);
    });
  }

  async onModuleDestroy() {
    if (this.redis) await this.redis.quit();
  }

  async bumpAll(): Promise<void> {
    if (!this.redis) return;
    try {
      await Promise.all([
        this.redis.incr(versionKey(CACHE_NS.catalog)),
        this.redis.incr(versionKey(CACHE_NS.coverage)),
        this.redis.incr(versionKey(CACHE_NS.settings)),
      ]);
    } catch (error) {
      this.logger.warn(
        `Redis bump failed: ${error instanceof Error ? error.message : error}`
      );
    }
  }
}
