import Redis from 'ioredis';
import { env } from '../config/env';
import { Rule } from '../types';

const CACHE_KEY = 'smartroute:active_rules';
const DEFAULT_TTL_MS = 60_000;

export class RuleCache {
  private memoryCache: { rules: Rule[]; expiresAt: number } | null = null;
  private redis: Redis | null = null;

  constructor() {
    if (env.redisUrl) {
      try {
        this.redis = new Redis(env.redisUrl, {
          lazyConnect: true,
          maxRetriesPerRequest: 1,
          enableOfflineQueue: false,
        });
        this.redis.on('error', () => {
          // Gracefully degrade to in-memory cache if Redis is unreachable
        });
      } catch {
        this.redis = null;
      }
    }
  }

  public async get(): Promise<Rule[] | null> {
    if (this.redis && this.redis.status === 'ready') {
      try {
        const raw = await this.redis.get(CACHE_KEY);
        if (raw) {
          return JSON.parse(raw) as Rule[];
        }
      } catch {
        // Fall through to memory cache
      }
    }

    if (this.memoryCache && Date.now() < this.memoryCache.expiresAt) {
      return this.memoryCache.rules;
    }

    return null;
  }

  public async set(rules: Rule[], ttlMs = DEFAULT_TTL_MS): Promise<void> {
    this.memoryCache = {
      rules,
      expiresAt: Date.now() + ttlMs,
    };

    if (this.redis && this.redis.status === 'ready') {
      try {
        await this.redis.set(CACHE_KEY, JSON.stringify(rules), 'PX', ttlMs);
      } catch {
        // Ignore Redis write error; memory cache is populated
      }
    }
  }

  public async invalidate(): Promise<void> {
    this.memoryCache = null;

    if (this.redis && this.redis.status === 'ready') {
      try {
        await this.redis.del(CACHE_KEY);
      } catch {
        // Ignore Redis error
      }
    }
  }

  public async close(): Promise<void> {
    if (this.redis) {
      try {
        await this.redis.quit();
      } catch {
        this.redis.disconnect();
      }
    }
  }
}

export const ruleCache = new RuleCache();
