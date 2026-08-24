import Redis from "ioredis";
import { config } from "./config";

// Cache-first strategy per 13-Cache-Engine.md: Memory -> Redis -> (caller's
// fallback, typically Postgres then the external API). The API is always
// the last resort, never the first call.

const redis = new Redis(config.redisUrl, { lazyConnect: true, maxRetriesPerRequest: 1 });
redis.on("error", () => {
  // Redis being down must never take the app down — callers fall through
  // to their own fallback (DB/API) per the Cache Engine's error recovery chain.
});
let redisReady = false;
redis
  .connect()
  .then(() => {
    redisReady = true;
  })
  .catch(() => {
    redisReady = false;
  });

interface MemoryEntry {
  value: unknown;
  expiresAt: number;
}
const memoryCache = new Map<string, MemoryEntry>();

export async function getOrCompute<T>(
  key: string,
  ttlSeconds: number,
  compute: () => Promise<T>
): Promise<T> {
  const now = Date.now();
  const inMemory = memoryCache.get(key);
  if (inMemory && inMemory.expiresAt > now) {
    return inMemory.value as T;
  }

  if (redisReady) {
    try {
      const cached = await redis.get(key);
      if (cached !== null) {
        const value = JSON.parse(cached) as T;
        memoryCache.set(key, { value, expiresAt: now + Math.min(ttlSeconds, 30) * 1000 });
        return value;
      }
    } catch {
      // fall through to compute()
    }
  }

  const computed = await compute();
  memoryCache.set(key, { value: computed, expiresAt: now + Math.min(ttlSeconds, 30) * 1000 });
  if (redisReady) {
    redis.set(key, JSON.stringify(computed), "EX", ttlSeconds).catch(() => {});
  }
  return computed;
}

export async function invalidate(key: string): Promise<void> {
  memoryCache.delete(key);
  if (redisReady) {
    await redis.del(key).catch(() => {});
  }
}

// TTLs from 13-Cache-Engine.md's expiry policy table.
export const TTL = {
  prices: 60,
  indices: 60,
  technical: 300,
  news: 600,
  sentiment: 900,
  companyProfile: 86400,
  financials: 7 * 86400,
};
