/*
 * API endpoints for adaptive survey management.
 */

import { FastifyPluginAsync } from 'fastify';

import {
  countSurveys,
  countPublishedSurveys,
  listSurveys,
  listPublishedSurveys,
  findSurveyById,
  findCompleteSurvey,
  createSurvey,
  updateSurvey,
  deleteSurvey,
  createAdaptiveQuestion,
  updateAdaptiveQuestion,
  deleteAdaptiveQuestion,
  findAdaptiveQuestionById,
  createAdaptiveAnswerChoices,
  updateAdaptiveAnswer,
  deleteAdaptiveAnswer,
  setBranchRule,
  deleteBranchRule,
  publishSurvey,
  closeSurvey,
} from '../../db/survey.js';

import { validateSurvey } from '../../lib/surveyValidation.js';

import responseRoutes from './response.js';

import { config } from '../../config.js';
import { getSurveyAnalytics } from '../../db/surveyAnalytics.js';

type SurveyParams = {
  id: number;
};

type QuestionParams = {
  id: number;
  qid: number;
};

type AnswerParams = {
  id: number;
  aid: number;
};

type SurveyBody = {
  title: string;
  description: string;
};

type QuestionBody = {
  question: string;
  description: string;
};

type ChoicesBody = {
  choices: string[];
};

type AnswerBody = {
  description: string;
};

type BranchBody = {
  nextQuestionId: number | null;
};

const idSchema = {
  params: {
    type: 'object',
    properties: {
      id: { type: 'integer', minimum: 1 },
    },
    required: ['id'],
    additionalProperties: false,
  },
};

const questionParamsSchema = {
  params: {
    type: 'object',
    properties: {
      id: { type: 'integer', minimum: 1 },
      qid: { type: 'integer', minimum: 1 },
    },
    required: ['id', 'qid'],
    additionalProperties: false,
  },
};

const answerParamsSchema = {
  params: {
    type: 'object',
    properties: {
      id: { type: 'integer', minimum: 1 },
      aid: { type: 'integer', minimum: 1 },
    },
    required: ['id', 'aid'],
    additionalProperties: false,
  },
};

const listSchema = {
  querystring: {
    type: 'object',
    properties: {
      page: {
        type: 'integer',
        minimum: 1,
        default: 1,
      },
      limit: {
        type: 'integer',
        minimum: 1,
        maximum: 100,
        default: 10,
      },
    },
    additionalProperties: false,
  },
};

const surveyBodySchema = {
  body: {
    type: 'object',
    properties: {
      title: {
        type: 'string',
        minLength: 1,
        maxLength: 255,
      },
      description: {
        type: 'string',
      },
    },
    required: ['title', 'description'],
    additionalProperties: false,
  },
};

const questionBodySchema = {
  body: {
    type: 'object',
    properties: {
      question: {
        type: 'string',
        minLength: 1,
      },
      description: {
        type: 'string',
      },
    },
    required: ['question', 'description'],
    additionalProperties: false,
  },
};

const choicesBodySchema = {
  body: {
    type: 'object',
    properties: {
      choices: {
        type: 'array',
        minItems: 1,
        items: {
          type: 'string',
          minLength: 1,
        },
      },
    },
    required: ['choices'],
    additionalProperties: false,
  },
};

const answerBodySchema = {
  body: {
    type: 'object',
    properties: {
      description: {
        type: 'string',
        minLength: 1,
      },
    },
    required: ['description'],
    additionalProperties: false,
  },
};

const branchBodySchema = {
  body: {
    type: 'object',
    properties: {
      nextQuestionId: {
        anyOf: [
          {
            type: 'integer',
            minimum: 1,
          },
          {
            type: 'null',
          },
        ],
      },
    },
    required: ['nextQuestionId'],
    additionalProperties: false,
  },
};

const surveyapi: FastifyPluginAsync = async (fastify, _opts): Promise<void> => {
  const authenticated = [fastify.mustbeauthenticated];

  const adminOnly = [fastify.mustbeauthenticated, fastify.mustbeadmin];

  /**
   * Verify that a survey exists.
   */
  async function requireSurvey(id: number) {
    const survey = await findSurveyById(id);

    if (!survey) {
      throw fastify.httpErrors.notFound('survey does not exist');
    }

    return survey;
  }

  /**
   * Verify that a survey can be edited.
   */
  async function requireDraftSurvey(id: number) {
    const survey = await requireSurvey(id);

    if (survey.status !== 'draft') {
      throw fastify.httpErrors.conflict('only draft surveys can be modified');
    }

    return survey;
  }

  /**
   * Verify that a question belongs to a survey.
   */
  async function requireQuestion(surveyId: number, questionId: number) {
    const question = await findAdaptiveQuestionById(questionId);

    if (!question || question.surveyId !== surveyId) {
      throw fastify.httpErrors.notFound(
        'question does not exist in this survey',
      );
    }

    return question;
  }

  fastify.get<{
    Querystring: {
      page?: number;
      limit?: number;
    };
  }>(
    '/',
    {
      schema: listSchema,
      preHandler: authenticated,
    },
    async (req) => {
      const page = req.query.page ?? 1;
      const limit = req.query.limit ?? 10;

      if (req.user.role === 'admin') {
        return {
          surveys: await listSurveys(page, limit),
          count: await countSurveys(),
        };
      }

      return {
        surveys: await listPublishedSurveys(page, limit),
        count: await countPublishedSurveys(),
      };
    },
  );

  fastify.post<{
    Body: SurveyBody;
  }>(
    '/',
    {
      schema: surveyBodySchema,
      preHandler: adminOnly,
    },
    async (req, res) => {
      const { title, description } = req.body;

      if (!title.trim()) {
        throw fastify.httpErrors.badRequest('survey title cannot be empty');
      }

      const id = await createSurvey(title, description, req.user.id);

      const prefix = config.routes.api_prefix.replace(/\/$/, '');

      res.header('Location', `${prefix}/survey/${id}`);

      return res.code(201).send({
        id,
        message: 'new survey created',
      });
    },
  );

  fastify.get<{
    Params: SurveyParams;
  }>(
    '/:id',
    {
      schema: idSchema,
      preHandler: adminOnly,
    },
    async (req) => {
      const survey = await findCompleteSurvey(req.params.id);

      if (!survey) {
        throw fastify.httpErrors.notFound('survey does not exist');
      }

      return survey;
    },
  );

  fastify.put<{
    Params: SurveyParams;
    Body: SurveyBody;
  }>(
    '/:id',
    {
      schema: {
        ...idSchema,
        ...surveyBodySchema,
      },
      preHandler: adminOnly,
    },
    async (req) => {
      const id = req.params.id;

      await requireDraftSurvey(id);

      if (!req.body.title.trim()) {
        throw fastify.httpErrors.badRequest('survey title cannot be empty');
      }

      const result = await updateSurvey(id, req.body);

      if (!result) {
        throw fastify.httpErrors.conflict('survey could not be updated');
      }

      return {
        message: 'survey updated',
        survey: result,
      };
    },
  );

  fastify.delete<{
    Params: SurveyParams;
  }>(
    '/:id',
    {
      schema: idSchema,
      preHandler: adminOnly,
    },
    async (req) => {
      const id = req.params.id;

      await requireDraftSurvey(id);

      const result = await deleteSurvey(id);

      if (!result) {
        throw fastify.httpErrors.conflict('survey could not be deleted');
      }

      return {
        message: 'survey deleted',
      };
    },
  );

  fastify.post<{
    Params: SurveyParams;
    Body: QuestionBody;
  }>(
    '/:id/question',
    {
      schema: {
        ...idSchema,
        ...questionBodySchema,
      },
      preHandler: adminOnly,
    },
    async (req, res) => {
      const surveyId = req.params.id;

      await requireDraftSurvey(surveyId);

      if (!req.body.question.trim()) {
        throw fastify.httpErrors.badRequest('question cannot be empty');
      }

      const result = await createAdaptiveQuestion(
        surveyId,
        req.body.question,
        req.body.description,
      );

      if (!result) {
        throw fastify.httpErrors.conflict('question could not be created');
      }

      return res.code(201).send(result);
    },
  );

  fastify.put<{
    Params: QuestionParams;
    Body: QuestionBody;
  }>(
    '/:id/question/:qid',
    {
      schema: {
        ...questionParamsSchema,
        ...questionBodySchema,
      },
      preHandler: adminOnly,
    },
    async (req) => {
      const { id, qid } = req.params;

      await requireDraftSurvey(id);
      await requireQuestion(id, qid);

      if (!req.body.question.trim()) {
        throw fastify.httpErrors.badRequest('question cannot be empty');
      }

      const result = await updateAdaptiveQuestion(id, qid, req.body);

      if (!result) {
        throw fastify.httpErrors.conflict('question could not be updated');
      }

      return result;
    },
  );

  fastify.delete<{
    Params: QuestionParams;
  }>(
    '/:id/question/:qid',
    {
      schema: questionParamsSchema,
      preHandler: adminOnly,
    },
    async (req) => {
      const { id, qid } = req.params;

      await requireDraftSurvey(id);
      await requireQuestion(id, qid);

      const result = await deleteAdaptiveQuestion(id, qid);

      if (!result) {
        throw fastify.httpErrors.conflict('question could not be deleted');
      }

      return {
        message: 'question deleted',
      };
    },
  );

  fastify.post<{
    Params: QuestionParams;
    Body: ChoicesBody;
  }>(
    '/:id/question/:qid/answer',
    {
      schema: {
        ...questionParamsSchema,
        ...choicesBodySchema,
      },
      preHandler: adminOnly,
    },
    async (req, res) => {
      const { id, qid } = req.params;

      await requireDraftSurvey(id);
      await requireQuestion(id, qid);

      const choices = req.body.choices;

      if (choices.some((choice) => !choice.trim())) {
        throw fastify.httpErrors.badRequest('answer choices cannot be empty');
      }

      const result = await createAdaptiveAnswerChoices(qid, choices);

      if (!result) {
        throw fastify.httpErrors.conflict(
          'answer choices could not be created',
        );
      }

      return res.code(201).send(result);
    },
  );

  fastify.put<{
    Params: AnswerParams;
    Body: AnswerBody;
  }>(
    '/:id/answer/:aid',
    {
      schema: {
        ...answerParamsSchema,
        ...answerBodySchema,
      },
      preHandler: adminOnly,
    },
    async (req) => {
      const { id, aid } = req.params;

      await requireDraftSurvey(id);

      if (!req.body.description.trim()) {
        throw fastify.httpErrors.badRequest('answer cannot be empty');
      }

      const result = await updateAdaptiveAnswer(id, aid, req.body.description);

      if (!result) {
        throw fastify.httpErrors.notFound('answer could not be updated');
      }

      return result;
    },
  );

  fastify.delete<{
    Params: AnswerParams;
  }>(
    '/:id/answer/:aid',
    {
      schema: answerParamsSchema,
      preHandler: adminOnly,
    },
    async (req) => {
      const { id, aid } = req.params;

      await requireDraftSurvey(id);

      const result = await deleteAdaptiveAnswer(id, aid);

      if (!result) {
        throw fastify.httpErrors.notFound('answer could not be deleted');
      }

      return {
        message: 'answer deleted',
      };
    },
  );

  fastify.put<{
    Params: AnswerParams;
    Body: BranchBody;
  }>(
    '/:id/branch/:aid',
    {
      schema: {
        ...answerParamsSchema,
        ...branchBodySchema,
      },
      preHandler: adminOnly,
    },
    async (req) => {
      const { id, aid } = req.params;

      await requireDraftSurvey(id);

      const result = await setBranchRule(id, aid, req.body.nextQuestionId);

      if (!result) {
        throw fastify.httpErrors.badRequest('invalid branching rule');
      }

      return result;
    },
  );

  fastify.delete<{
    Params: AnswerParams;
  }>(
    '/:id/branch/:aid',
    {
      schema: answerParamsSchema,
      preHandler: adminOnly,
    },
    async (req) => {
      const { id, aid } = req.params;

      await requireDraftSurvey(id);

      const result = await deleteBranchRule(id, aid);

      if (!result) {
        throw fastify.httpErrors.notFound('branching rule does not exist');
      }

      return {
        message: 'branching rule removed',
      };
    },
  );

  fastify.post<{
    Params: SurveyParams;
  }>(
    '/:id/validate',
    {
      schema: idSchema,
      preHandler: adminOnly,
    },
    async (req) => {
      const definition = await findCompleteSurvey(req.params.id);

      if (!definition) {
        throw fastify.httpErrors.notFound('survey does not exist');
      }

      return validateSurvey(definition);
    },
  );

  fastify.post<{
    Params: SurveyParams;
  }>(
    '/:id/publish',
    {
      schema: idSchema,
      preHandler: adminOnly,
    },
    async (req, res) => {
      await requireDraftSurvey(req.params.id);

      const result = await publishSurvey(req.params.id);

      if (!result.success) {
        return res.code(400).send({
          success: false,
          errors: result.errors,
        });
      }
      await fastify.redis.del(`survey:analytics:${req.params.id}`);

      fastify.broadcastSurveyUpdate(req.params.id);

      return result;
    },
  );

  fastify.post<{
    Params: SurveyParams;
  }>(
    '/:id/close',
    {
      schema: idSchema,
      preHandler: adminOnly,
    },
    async (req) => {
      await requireSurvey(req.params.id);

      const result = await closeSurvey(req.params.id);

      if (!result) {
        throw fastify.httpErrors.conflict(
          'only published surveys can be closed',
        );
      }
      await fastify.redis.del(`survey:analytics:${req.params.id}`);

      fastify.broadcastSurveyUpdate(req.params.id);

      return {
        message: 'survey closed',
        survey: result,
      };
    },
  );
  /**
   * GET /api/survey/:id/analytics
   * Retrieve cached adaptive survey analytics.
   */
  fastify.get<{
    Params: SurveyParams;
  }>(
    '/:id/analytics',
    {
      schema: idSchema,
      preHandler: adminOnly,
    },
    async (req, res) => {
      const surveyId = req.params.id;

      const cacheKey = `survey:analytics:${surveyId}`;

      // Check Redis for cached analytics.
      const cached = await fastify.redis.get(cacheKey);

      if (cached !== null) {
        fastify.log.info(`Survey analytics cache HIT: ${surveyId}`);

        return res.code(200).send(JSON.parse(cached));
      }

      fastify.log.info(`Survey analytics cache MISS: ${surveyId}`);

      // Calculate analytics from PostgreSQL.
      const analytics = await getSurveyAnalytics(surveyId);

      if (!analytics) {
        throw fastify.httpErrors.notFound('Survey not found.');
      }

      // Cache published and closed survey analytics.
      if (analytics.status !== 'draft') {
        await fastify.redis.set(cacheKey, JSON.stringify(analytics), {
          EX: 60,
        });
      }

      return res.code(200).send(analytics);
    },
  );
  // Register survey participation endpoints.
  await fastify.register(responseRoutes);
};

export default surveyapi;
