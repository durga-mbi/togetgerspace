import Redis from 'ioredis';
import { env } from '../config/env';
import { logger } from '../utils/logger';

let redisClient: Redis | null = null;

// In-memory fallback store when Redis is unavailable (e.g., free-tier hosting without Redis)
const memoryStore = new Map<string, { value: string; expiresAt?: number }>();

const getMem = (key: string): string | null => {
  const entry = memoryStore.get(key);
  if (!entry) return null;
  if (entry.expiresAt && Date.now() > entry.expiresAt) {
    memoryStore.delete(key);
    return null;
  }
  return entry.value;
};

const memoryFallback = {
  async get(key: string): Promise<string | null> {
    return getMem(key);
  },
  async set(key: string, value: string, mode?: string, duration?: number): Promise<'OK'> {
    const expiresAt =
      mode === 'EX' && typeof duration === 'number'
        ? Date.now() + duration * 1000
        : undefined;
    memoryStore.set(key, { value, expiresAt });
    return 'OK';
  },
  async setex(key: string, seconds: number, value: string): Promise<'OK'> {
    memoryStore.set(key, { value, expiresAt: Date.now() + seconds * 1000 });
    return 'OK';
  },
  async del(...keys: string[]): Promise<number> {
    let count = 0;
    for (const k of keys) {
      if (memoryStore.delete(k)) count++;
    }
    return count;
  },
  async expire(key: string, seconds: number): Promise<number> {
    const entry = memoryStore.get(key);
    if (!entry) return 0;
    entry.expiresAt = Date.now() + seconds * 1000;
    return 1;
  },
} as unknown as Redis;

export const connectRedis = (): Redis => {
  if (redisClient) return redisClient;

  redisClient = new Redis(env.REDIS_URL, {
    lazyConnect: true,
    retryStrategy: (times) => {
      if (times > 5) {
        logger.error('Redis connection failed after maximum retries');
        return null;
      }
      return Math.min(times * 1000, 3000);
    },
  });

  redisClient.on('connect', () => {
    logger.info('✅ Redis connected successfully');
  });

  redisClient.on('error', (error) => {
    logger.error('❌ Redis error', { error: error.message });
  });

  redisClient.on('reconnecting', () => {
    logger.warn('⚠️  Redis reconnecting...');
  });

  redisClient.connect().catch((err) => {
    logger.error('Redis initial connection failed', { error: err.message });
  });

  return redisClient;
};

export const getRedis = (): Redis => {
  if (!redisClient || redisClient.status !== 'ready') {
    return memoryFallback;
  }
  return redisClient;
};
