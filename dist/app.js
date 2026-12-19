import { join } from 'node:path';
import AutoLoad from '@fastify/autoload';
import { config } from './config.js';
import { dirname } from 'path';
import { fileURLToPath } from 'url';
const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);
const options = {
    ajv: { customOptions: { removeAdditional: false } },
};
const app = async (fastify, opts) => {
    void fastify.register(AutoLoad, {
        dir: join(__dirname, 'plugins'),
        options: opts,
    });
    void fastify.register(async (scoped) => {
        void scoped.register(AutoLoad, {
            dir: join(__dirname, 'routes'),
            options: opts,
        });
    }, { prefix: config.routes.api_prefix });
};
export default app;
export { app, options };
//# sourceMappingURL=app.js.map