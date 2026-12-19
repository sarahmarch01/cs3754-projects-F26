/*
 * Starter code for stage 3.
 */
import { FastifyPluginAsync } from 'fastify';
// Functions imported from database layer
import {
  countQuestions,
  listQuestions,
  findQuestionById,
  createQuestion,
  createAnswerChoices,
  deleteQuestionWithDependents,
  replaceQuestion,
  insertVote,
  findUserVote,
  getVoteResults,
  findAnswerChoicesById,
} from '../../db/questions.js';

/* JSON schemas used for various requests. */
const newQuestionRequestSchema = {
  body: {
    type: 'object',
    properties: {
      question: { type: 'string', minLength: 1 } /* Question heading. */,
      description: { type: 'string' } /* Description (subtext) */,
      choices: {
        type: 'array',
        items: {
          /* Ordered list of choices (strings) */ type: 'string',
        },
      },
    },
    required: ['question', 'description', 'choices'],
    additionalProperties: false,
  },
};

const idSchema = {
  params: {
    type: 'object',
    properties: {
      id: { type: 'integer' },
    },
    required: ['id'],
  },
};

const questionsListQuerySchema = {
  querystring: {
    type: 'object',
    properties: {
      page: { type: 'integer', minimum: 1, default: 1 },
      limit: { type: 'integer', minimum: 1, default: 10 },
    },
    additionalProperties: false,
  },
};

const newQuestionReturnSchema = {
  type: 'object',
  properties: {
    id: { type: 'integer' },
    message: { type: 'string' },
  },
  required: ['id', 'message'],
  additionalProperties: false,
};

const questionResponseSchema = {
  type: 'object',
  properties: {
    id: { type: 'integer' },
    createdAt: { format: 'date-time' },
    question: { type: 'string', minLength: 1 },
    description: { type: 'string' },
    choices: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          id: { type: 'integer' } /* answerchoice id */,
          description: { type: 'string' } /* description of answer option */,
        },
      },
    },
  },
  additionalProperties: false,
};

const resultResponseSchema = {
  type: 'array',
  items: {
    type: 'object',
    properties: {
      choice: { type: 'integer' },
      count: { type: 'integer' },
    },
    additionalProperties: false,
  },
};

const messageSchema = {
  type: 'object',
  properties: {
    message: { type: 'string' },
  },
  required: ['message'],
  additionalProperties: false,
};

const voteRequestSchema = {
  body: {
    type: 'object',
    properties: {
      choice: { type: 'integer' },
    },
    required: ['choice'],
  },
};

const voteResponseSchema = {
  type: 'object',
  properties: {
    answerchoiceid: { type: 'integer' },
    surveyid: { type: 'integer' },
    userid: { type: 'integer' },
  },
  required: ['answerchoiceid', 'surveyid', 'userid'],
};

const questionapi: FastifyPluginAsync = async (
  fastify,
  _opts,
): Promise<void> => {
  /* Get list of all questions.
   * Should support paging via page + limit
   * Should support a count with the total number of questions
   */
  fastify.get<{ Querystring: { page?: number; limit?: number } }>(
    '/',
    {
      schema: {
        ...questionsListQuerySchema,
      },
      preHandler: [fastify.mustbeauthenticated],
    },
    async (req, _res) => {
      /* Implement this using countQuestions and listQuestions. */
      /* return { questions: questionpage, count: total }; */
      // limit, page w default
      const page = req.query.page ?? 1;
      const limit = req.query.limit ?? 10;
      const questionpage = await listQuestions(page, limit);

      const total = await countQuestions();

      return {
        questions: questionpage,
        count: total,
      };
    },
  );

  /*
   * Create a new question by specifying the question text, description, and
   * answer choices.
   *
   * Admin only.
   */
  fastify.post<{
    Body: {
      question: string;
      description: string;
      choices: string[];
    };
  }>(
    '/',
    {
      schema: {
        ...newQuestionRequestSchema,
        response: {
          201: {
            ...newQuestionReturnSchema,
          },
        },
      },
      preHandler: [fastify.mustbeauthenticated, fastify.mustbeadmin],
    },
    async (req, res) => {
      /**Implement this.
       * Might use createQuestion, createAnswerChoices
       *
       * check if admin,
       * need all info to create question
       */
      // check request body, admin and auth has been checked
      if (req.body.choices.length === 0) {
        throw fastify.httpErrors.badRequest('missing information');
      }
      // create answers and question
      const values = req.body;
      const newQID = await createQuestion(values.question, values.description);
      await createAnswerChoices(newQID, values.choices);
      res.header('Location', `/api/question/${newQID}`);
      return res.code(201).send({
        id: newQID,
        message: 'new question created',
      });
    },
  );

  /* Get one question.
   * Include answerchoice with (id, description).
   */
  fastify.get<{
    Params: { id: number };
  }>(
    '/:id',
    {
      schema: {
        ...idSchema,
        response: {
          200: {
            ...questionResponseSchema,
          },
        },
      },
      preHandler: [fastify.mustbeauthenticated],
    },
    async (req, _res) => {
      /** Implement this
       * Could use findQuestionById + post processing.
       *
       * add cached response
       */
      const id = req.params.id;
      const cached = await fastify.redis.json.get(`question:${id}`);
      if (cached !== null) return cached;

      const curr = await findQuestionById(id);
      if (!curr) {
        throw fastify.httpErrors.notFound();
      }

      const choices = await findAnswerChoicesById(id);
      const response = {
        ...curr,
        createdAt: curr.createdAt.toISOString(),
        choices: choices.map((choice) => ({
          id: choice.id,
          description: choice.description,
        })),
      };
      await fastify.redis.json.set(`question:${id}`, '$', response);
      return response;
    },
  );

  /*
   * Update a question.
   * This should delete all votes on this question and all previous answer choices,
   * and replace them with the new choices.
   * Admin only.
   */
  fastify.put<{
    Params: { id: number };
    Body: {
      question: string;
      description: string;
      choices: string[];
    };
  }>(
    '/:id',
    {
      schema: {
        ...idSchema,
        ...newQuestionRequestSchema,
        response: {
          200: {
            ...messageSchema,
          },
        },
      },
      preHandler: [fastify.mustbeauthenticated, fastify.mustbeadmin],
    },
    async (req, _res) => {
      /** Implement this.
       * Could use replaceQuestion
       *
       * Params: { id: number };
       * Body: {
       * question: string;
       * description: string;
       * choices: string[];
       * };
       * update q
       * admin only
       * delete all previous votes, answer choices
       */
      // find the question, error if no question
      const found = await findQuestionById(req.params.id);
      if (!found) {
        throw fastify.httpErrors.notFound('question does not exist');
      }
      await replaceQuestion(
        req.params.id,
        req.body.question,
        req.body.description,
        req.body.choices,
      );
      await fastify.redis.del([
        `question:${req.params.id}`,
        `results:${req.params.id}`,
      ]);
      const results = await getVoteResults(req.params.id);
      fastify.broadcastResults(req.params.id, results);
      return {
        message: 'question updated',
      };
    },
  );

  /* Delete a question.
   * This must delete all votes and answer choices associated with this question.
   * Admin only.
   */
  fastify.delete<{
    Params: { id: number };
  }>(
    '/:id',
    {
      schema: {
        ...idSchema,
      },
      preHandler: [fastify.mustbeauthenticated, fastify.mustbeadmin],
    },
    async (req, _res) => {
      /* Implement this. Could use deleteQuestionWithDependents */
      // check if question exists
      const found = await findQuestionById(req.params.id);
      if (!found) {
        throw fastify.httpErrors.notFound('question does not exist');
      }
      const deleted = await deleteQuestionWithDependents(req.params.id);
      if (!deleted) {
        throw fastify.httpErrors.notFound('question does not exist');
      }

      await fastify.redis.del([
        `question:${req.params.id}`,
        `results:${req.params.id}`,
      ]);

      return {
        message: 'question deleted',
      };
    },
  );

  /* vote on a question.
   * Takes answerchoice id in body.
   * Replaces any previous vote.
   */
  fastify.post<{
    Body: {
      choice: number;
    };
    Params: { id: number };
  }>(
    '/:id/vote',
    {
      schema: {
        ...idSchema,
        ...voteRequestSchema,
        response: {
          200: {
            ...messageSchema,
          },
        },
      },
      preHandler: [fastify.mustbeauthenticated],
    },
    async (req, _res) => {
      /** Implement this.
       * Could use insertVote
       * vote on a question.
       * Takes answerchoice id in body.
       * Replaces any previous vote.
       */
      // get question ID, answer choice ID, and logged-in user ID
      const surveyid = req.params.id;
      const answerchoiceid = req.body.choice;
      const userid = req.user.id;
      // check that the question exists
      const question = await findQuestionById(surveyid);

      if (!question) {
        throw fastify.httpErrors.notFound('question does not exist');
      }
      const choices = await findAnswerChoicesById(surveyid);
      const validChoice = choices.some(
        (choice) => choice.id === answerchoiceid,
      );
      if (!validChoice) {
        throw fastify.httpErrors.badRequest(
          'invalid answer choice for this question',
        );
      }
      await insertVote(answerchoiceid, surveyid, userid);
      await fastify.redis.del([
        `results:${surveyid}`,
        `vote:${surveyid}:${userid}`,
      ]);

      const results = await getVoteResults(surveyid);
      console.log('BROADCASTING RESULTS:', surveyid, results);
      fastify.broadcastResults(surveyid, results);

      return {
        message: 'vote recorded',
      };
    },
  );

  // retrieve user's previous vote
  fastify.get<{
    Params: { id: number };
  }>(
    '/:id/vote',
    {
      schema: {
        ...idSchema,
        response: {
          200: {
            ...voteResponseSchema,
          },
        },
      },
      preHandler: [fastify.mustbeauthenticated],
    },
    async (req, _res) => {
      /** Implement this.
       * Could use findUserVote
       *
       * cache this response       *
       */
      const id = req.params.id;
      const userid = req.user.id;
      const cached = await fastify.redis.json.get(`vote:${id}:${userid}`);
      if (cached !== null) {
        return cached;
      }

      const foundVote = await findUserVote(id, userid);
      if (!foundVote) {
        //throw fastify.httpErrors.notFound('vote not found');
        return;
      }
      const response = {
        answerchoiceid: foundVote.answerchoiceid,
        surveyid: foundVote.surveyid,
        userid: userid,
      };
      await fastify.redis.json.set(`vote:${id}:${userid}`, '$', response);

      return response;
    },
  );

  /*
   * Retrieve vote totals.
   *
   * Tabulated by answerchoiceid
   */
  fastify.get<{
    Params: { id: number };
  }>(
    '/:id/results',
    {
      schema: {
        ...idSchema,
        response: {
          200: {
            ...resultResponseSchema,
          },
        },
      },
      preHandler: [fastify.mustbeauthenticated],
    },
    async (req, _res) => {
      /* Implement this.
       * Could use getVoteResults
       */
      const id = req.params.id;
      const cached = await fastify.redis.json.get(`results:${id}`);
      if (cached !== null) {
        return cached;
      }
      const results = await getVoteResults(id);
      await fastify.redis.json.set(`results:${id}`, '$', results);
      //check vote
      return results;
    },
  );
};

export default questionapi;
