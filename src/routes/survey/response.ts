/*
 * API endpoints for adaptive survey participation.
 */

import { FastifyPluginAsync } from 'fastify';

import {
  findSurveyAttemptById,
  listUserAttempts,
  startSurvey,
  getCurrentQuestion,
  findAttemptResponses,
  submitSurveyAnswer,
} from '../../db/surveyResponse.js';

import { findSurveyById } from '../../db/survey.js';

type IdParams = {
  id: number;
};

type SubmitAnswerBody = {
  questionId: number;
  answerId: number;
};

const idSchema = {
  params: {
    type: 'object',
    properties: {
      id: {
        type: 'integer',
        minimum: 1,
      },
    },
    required: ['id'],
    additionalProperties: false,
  },
};

const submitAnswerSchema = {
  body: {
    type: 'object',
    properties: {
      questionId: {
        type: 'integer',
        minimum: 1,
      },
      answerId: {
        type: 'integer',
        minimum: 1,
      },
    },
    required: ['questionId', 'answerId'],
    additionalProperties: false,
  },
};

const responseRoutes: FastifyPluginAsync = async (
  fastify,
  _opts,
): Promise<void> => {
  const authenticated = [fastify.mustbeauthenticated];

  /**
   * Start or resume a survey.
   */
  fastify.post<{
    Params: IdParams;
  }>(
    '/:id/start',
    {
      schema: idSchema,
      preHandler: authenticated,
    },
    async (req) => {
      const surveyId = req.params.id;
      const userId = req.user.id;

      const survey = await findSurveyById(surveyId);

      if (!survey || survey.status === 'draft') {
        throw fastify.httpErrors.notFound('survey is not available');
      }

      const result = await startSurvey(surveyId, userId);

      if (!result.success) {
        throw fastify.httpErrors.conflict(
          result.error ?? 'survey could not be started',
        );
      }
      // Invalidate analytics when a new participant starts.
      if (!result.resumed) {
        await fastify.redis.del(`survey:analytics:${surveyId}`);

        fastify.broadcastSurveyUpdate(surveyId);
      }

      return result;
    },
  );

  /**
   * Retrieve a user's survey history.
   */
  fastify.get(
    '/attempts',
    {
      preHandler: authenticated,
    },
    async (req) => {
      return await listUserAttempts(req.user.id);
    },
  );

  /**
   * Retrieve an individual attempt.
   */
  fastify.get<{
    Params: IdParams;
  }>(
    '/attempt/:id',
    {
      schema: idSchema,
      preHandler: authenticated,
    },
    async (req) => {
      const attempt = await findSurveyAttemptById(req.params.id, req.user.id);

      if (!attempt) {
        throw fastify.httpErrors.notFound('survey attempt not found');
      }

      return attempt;
    },
  );

  /**
   * Retrieve the current survey question.
   */
  fastify.get<{
    Params: IdParams;
  }>(
    '/attempt/:id/question',
    {
      schema: idSchema,
      preHandler: authenticated,
    },
    async (req) => {
      const result = await getCurrentQuestion(req.params.id, req.user.id);

      if (!result.success) {
        throw fastify.httpErrors.notFound(result.error ?? 'question not found');
      }

      return result;
    },
  );

  /**
   * Submit an answer and advance the survey.
   */
  fastify.post<{
    Params: IdParams;
    Body: SubmitAnswerBody;
  }>(
    '/attempt/:id/answer',
    {
      schema: {
        ...idSchema,
        ...submitAnswerSchema,
      },
      preHandler: authenticated,
    },
    async (req) => {
      const attemptId = req.params.id;
      const userId = req.user.id;

      const attempt = await findSurveyAttemptById(attemptId, userId);

      if (!attempt) {
        throw fastify.httpErrors.notFound('survey attempt not found');
      }

      const result = await submitSurveyAnswer(
        attemptId,
        userId,
        req.body.questionId,
        req.body.answerId,
      );

      if (!result.success) {
        if (result.error === 'Invalid answer choice') {
          throw fastify.httpErrors.badRequest(result.error);
        }

        throw fastify.httpErrors.conflict(
          result.error ?? 'answer could not be submitted',
        );
      }

      // Invalidate cached analytics after submitting an answer.
      await fastify.redis.del(`survey:analytics:${attempt.surveyId}`);

      // Notify administrators viewing the results.
      fastify.broadcastSurveyUpdate(attempt.surveyId);

      return result;
    },
  );

  /**
   * Retrieve previous survey responses.
   */
  fastify.get<{
    Params: IdParams;
  }>(
    '/attempt/:id/responses',
    {
      schema: idSchema,
      preHandler: authenticated,
    },
    async (req) => {
      const result = await findAttemptResponses(req.params.id, req.user.id);

      if (!result) {
        throw fastify.httpErrors.notFound('survey attempt not found');
      }

      return result;
    },
  );
};

export default responseRoutes;
