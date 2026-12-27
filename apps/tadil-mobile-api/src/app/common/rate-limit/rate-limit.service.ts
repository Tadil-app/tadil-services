import { Injectable, Logger, OnModuleDestroy } from '@nestjs/common';
import Redis from 'ioredis';
import type { RateLimitRule } from './rate-limit.policy';

export type RateLimitDecision = {
  allowed: boolean;
  limit: number;
  remaining: number;
  retryAfterSec: number;
};

type MemoryHit = { count: number; resetAt: number };

const INCREMENT_LUA = `
local current = redis.call('INCR', KEYS[1])
if current == 1 then
  redis.call('EXPIRE', KEYS[1], ARGV[1])
end
local ttl = redis.call('TTL', KEYS[1])
return { current, ttl }
`;

@Injectable()
export class RateLimitService implements OnModuleDestroy {
  private readonly logger = new Logger(RateLimitService.name);
  private readonly redis: Redis | null;
  private readonly memory = new Map<string, MemoryHit>();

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

  enabled(): boolean {
    return process.env.RATE_LIMIT_DISABLED !== 'true';
  }

  async onModuleDestroy() {
    if (this.redis) await this.redis.quit();
  }

  async consume(rules: RateLimitRule[]): Promise<RateLimitDecision> {
    let tightest: RateLimitDecision = {
      allowed: true,
      limit: rules[0]?.limit ?? 0,
      remaining: rules[0]?.limit ?? 0,
      retryAfterSec: 0,
    };

    for (const rule of rules) {
      const decision = await this.hit(rule);
      if (
        decision.remaining < tightest.remaining ||
        tightest.limit === 0
      ) {
        tightest = decision;
      }
      if (!decision.allowed) return decision;
    }

    return tightest;
  }

  private async hit(rule: RateLimitRule): Promise<RateLimitDecision> {
    const window = Math.floor(Date.now() / 1000 / rule.windowSec);
    const key = `rl:${rule.name}:${rule.id}:${window}`;
    const hit = this.redis
      ? await this.hitRedis(key, rule.windowSec)
      : this.hitMemory(key, rule.windowSec);
    const resolved = hit ?? this.hitMemory(key, rule.windowSec);
    const remaining = Math.max(0, rule.limit - resolved.count);
    return {
      allowed: resolved.count <= rule.limit,
      limit: rule.limit,
      remaining,
      retryAfterSec: Math.max(1, resolved.ttlSec),
    };
  }

  private async hitRedis(
    key: string,
    windowSec: number
  ): Promise<{ count: number; ttlSec: number } | null> {
    if (!this.redis) return null;
    try {
      const result = (await this.redis.eval(
        INCREMENT_LUA,
        1,
        key,
        String(windowSec)
      )) as [number, number];
      const count = Number(result?.[0] ?? 0);
      const ttl = Number(result?.[1] ?? windowSec);
      return { count, ttlSec: ttl > 0 ? ttl : windowSec };
    } catch (error) {
      this.logger.warn(
        `Redis rate limit failed: ${error instanceof Error ? error.message : error}`
      );
      return null;
    }
  }

  private hitMemory(
    key: string,
    windowSec: number
  ): { count: number; ttlSec: number } {
    const now = Date.now();
    this.prune(now);
    const current = this.memory.get(key);
    if (!current || current.resetAt <= now) {
      const resetAt = now + windowSec * 1000;
      this.memory.set(key, { count: 1, resetAt });
      return { count: 1, ttlSec: windowSec };
    }
    current.count += 1;
    return {
      count: current.count,
      ttlSec: Math.max(1, Math.ceil((current.resetAt - now) / 1000)),
    };
  }

  private prune(now: number) {
    if (this.memory.size < 10_000) return;
    for (const [key, hit] of this.memory) {
      if (hit.resetAt <= now) this.memory.delete(key);
    }
  }
}
