import { FastifyPluginAsync } from 'fastify';

const root: FastifyPluginAsync = async (fastify, _opts): Promise<void> => {
  fastify.get('/', async function () {
    return { root: true };
  });
  fastify.get('/health', async () => {
    return { status: 'ok' };
  });
};

export default root;
