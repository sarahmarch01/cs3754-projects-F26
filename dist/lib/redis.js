import { createClient } from 'redis';
import { config } from '../config.js';
export function createRedisClient() {
    return createClient({
        url: `redis://${config.redis.host}:${config.redis.port}/${config.redis.db}`,
    });
}
//# sourceMappingURL=redis.js.map