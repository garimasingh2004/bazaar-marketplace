const Redis = require('ioredis');
const logger = require('./logger');

let redisClient;

const connectRedis = () => {
  const client = new Redis(process.env.REDIS_URL || 'redis://localhost:6379', {
    maxRetriesPerRequest: 3,
    enableReadyCheck: true,
    retryStrategy(times) {
      const delay = Math.min(times * 50, 2000);
      return delay;
    }
  });

  client.on('connect', () => logger.info('Redis client connected'));
  client.on('error', (err) => logger.error(`Redis error: ${err.message}`));
  client.on('close', () => logger.warn('Redis connection closed'));

  redisClient = client;
  return client;
};

const getRedisClient = () => {
  if (!redisClient) return connectRedis();
  return redisClient;
};

// Cache helpers
const cache = {
  async get(key) {
    const client = getRedisClient();
    const data = await client.get(key);
    return data ? JSON.parse(data) : null;
  },

  async set(key, value, ttlSeconds = 3600) {
    const client = getRedisClient();
    await client.setex(key, ttlSeconds, JSON.stringify(value));
  },

  async del(key) {
    const client = getRedisClient();
    await client.del(key);
  },

  async delPattern(pattern) {
    const client = getRedisClient();
    const keys = await client.keys(pattern);
    if (keys.length) await client.del(...keys);
  }
};

module.exports = { connectRedis, getRedisClient, cache };
