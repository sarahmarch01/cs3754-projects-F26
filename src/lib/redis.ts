import { createClient } from 'redis';
import { config } from '../config.js';

/* Create a new Redis client that connects to the configured Redis
 * server and database
 */
export function createRedisClient() {
  return createClient({
    url: `redis://${config.redis.host}:${config.redis.port}/${config.redis.db}`,
  });
}

export type RedisClient = ReturnType<typeof createRedisClient>;

// Declare that fastify.redis has the same type as what createRedisClient returns
declare module 'fastify' {
  interface FastifyInstance {
    redis: RedisClient;
  }
}
