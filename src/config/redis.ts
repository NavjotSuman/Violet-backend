import Redis from 'ioredis';

let redis: Redis;

const connectRedis = (): Redis => {
  const url = process.env.REDIS_URL;

  if (!url) {
    throw new Error('REDIS_URL is not defined in environment variables');
  }

  redis = new Redis(url, {
    // Upstash requires TLS — ioredis handles rediss:// automatically
    maxRetriesPerRequest: 3,
    lazyConnect: false,
  });

  redis.on('connect', () => console.log('✅ Redis connected'));
  redis.on('error', (err) => console.error('❌ Redis error:', err.message));

  return redis;
};

// Getter used by other modules after connectRedis() has been called
export const getRedis = (): Redis => {
  if (!redis) throw new Error('Redis not initialised — call connectRedis() first');
  return redis;
};

export default connectRedis;
