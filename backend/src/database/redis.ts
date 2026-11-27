import Redis from 'ioredis';
import { env } from '../config/env';
import { logger } from '../utils/logger';

let redisClient: Redis | null = null;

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
  if (!redisClient) {
    throw new Error('Redis not initialized. Call connectRedis() first.');
  }
  return redisClient;
};
