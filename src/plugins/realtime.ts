/**
 * **On the server**, write a plugin `src/plugins/realtime.ts` that creates a
 * socket.io `Server` on `fastify.server` and connects the Redis adapter. Clients
 * looking at the results page of a question should join a
 * [room](https://socket.io/docs/v4/rooms/) for that question, and whenever
 * someone votes, your vote route should broadcast the updated results into that
 * room. A convenient way to do the latter is to have the plugin decorate fastify
 * with a function that the vote route can call.
 * Why the Redis adapter? Each replica only knows the clients connected to it.
 * When a vote reaches replica 1, a broadcast from replica 1 only reaches the
 * clients of replica 1. The adapter publishes every broadcast through Redis, so
 * that replica 2 can forward it to its own clients in the room as well.
 *
 * The adapter needs two Redis connections, because a connection that subscribes
 * can't do anything else. For instance:
 *
 */

import fp from 'fastify-plugin';
import { Server } from 'socket.io';
import { createAdapter } from '@socket.io/redis-adapter';
import { createClient as createRedisClient } from 'redis';
import { AccessPayload } from '../routes/auth-utils.js';
// question results
type VoteResult = {
  choice: number;
  count: number;
};
// on update
//add new fastify function that allows the adapters to connect to fastify
//so routes continue to work
declare module 'fastify' {
  interface FastifyInstance {
    broadcastResults: (questionId: number, results: VoteResult[]) => void;

    broadcastSurveyUpdate: (surveyId: number) => void;
  }
}

export default fp(async (fastify) => {
  const io = new Server(fastify.server);
  //publisher can send message publish etc
  const pubClient = createRedisClient({
    url:
      process.env.REDIS_URL ??
      (process.env.NODE_ENV === 'production'
        ? 'redis://redis:6379'
        : 'redis://localhost:6379'),
  });
  //subscriber viewer who sees and recieves message
  //has same connection configuration
  const subClient = pubClient.duplicate();

  pubClient.on('error', (err) => {
    console.error('Redis publisher error:', err);
  });

  subClient.on('error', (err) => {
    console.error('Redis subscriber error:', err);
  });
  //One connection publishes updates, and the other listens for updates from other replicas.
  //on promise, connect both
  //promise allows happening at the same time
  await Promise.all([pubClient.connect(), subClient.connect()]);
  console.log('Redis publisher ready:', pubClient.isReady);
  console.log('Redis subscriber ready:', subClient.isReady);

  //attach the adapter share room broadcasts between replicas using Redis
  io.adapter(createAdapter(pubClient, subClient));
  //on connection connect to room
  io.on('connection', (socket) => {
    console.log('CONNECTED:', socket.id);

    // Existing question rooms.
    socket.on('join-question', (questionId: number) => {
      if (!Number.isSafeInteger(questionId) || questionId < 1) {
        return;
      }

      socket.join(`question:${questionId}`);
    });

    socket.on('leave-question', (questionId: number) => {
      socket.leave(`question:${questionId}`);
    });

    // Adaptive survey rooms.
    socket.on(
      'join-survey',
      async (data: { surveyId: number; accessToken: string }) => {
        if (
          !data ||
          !Number.isSafeInteger(data.surveyId) ||
          data.surveyId < 1 ||
          typeof data.accessToken !== 'string'
        ) {
          return;
        }

        // Verify administrator authentication.
        try {
          const user = fastify.jwt.access.verify<AccessPayload>(
            data.accessToken,
          );

          if (user.role !== 'admin') {
            return;
          }

          await socket.join(`survey:${data.surveyId}`);

          console.log('JOINED SURVEY:', socket.id, `survey:${data.surveyId}`);

          socket.emit('survey-joined', data.surveyId);
        } catch {
          console.log('Unauthorized survey room request');
        }
      },
    );

    socket.on('leave-survey', (surveyId: number) => {
      socket.leave(`survey:${surveyId}`);
    });
  });

  // Broadcast adaptive survey updates.
  // Broadcast original question results.
  fastify.decorate(
    'broadcastResults',
    (questionId: number, results: VoteResult[]) => {
      const room = `question:${questionId}`;

      console.log('BROADCASTING TO:', room);

      io.to(room).emit('results-updated', results);
    },
  );
  fastify.decorate('broadcastSurveyUpdate', (surveyId: number) => {
    const room = `survey:${surveyId}`;

    console.log('BROADCASTING SURVEY UPDATE TO:', room);

    console.log(
      'LOCAL SURVEY ROOM MEMBERS:',
      io.sockets.adapter.rooms.get(room)?.size ?? 0,
    );

    io.to(room).emit('survey-updated', {
      surveyId,
    });
  });
  //room cleanup
  fastify.addHook('preClose', async () => {
    io.disconnectSockets(true);
  });
  //exit room
  fastify.addHook('onClose', async () => {
    await new Promise<void>((resolve) => {
      io.close(() => resolve());
    });
    await Promise.all([pubClient.quit(), subClient.quit()]);
  });
});
