// Vitest-compatible helper for building the Fastify app.
// Registers plugins and routes directly to avoid autoload's
// dynamic import of .ts files (which Node's ESM loader can't handle).
import Fastify from 'fastify';
import sensiblePlugin from '../src/plugins/sensible.js';
import supportPlugin from '../src/plugins/support.js';
import rootRoute from '../src/routes/root.js';
import userRoute from '../src/routes/user/index.js';

export const API_PREFIX = '/api';
export const USER_PREFIX = `${API_PREFIX}/user`;

export async function build() {
  const fastify = Fastify({
    ajv: { customOptions: { removeAdditional: false } },
  });
  await fastify.register(sensiblePlugin);
  await fastify.register(supportPlugin);
  await fastify.register(rootRoute, { prefix: API_PREFIX });
  await fastify.register(userRoute, { prefix: USER_PREFIX });
  await fastify.ready();
  return fastify;
}
