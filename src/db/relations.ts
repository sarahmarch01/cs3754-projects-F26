import { defineRelations } from 'drizzle-orm';
import * as schema from './schema.js';

/*
 * This relation builder explains to drizzle that there is a 1:many
 * relationship between surveyquestions and answer choices.
 */
export const relations = defineRelations(schema, (r) => ({
  /* 1:many relationship from surveyquestion.id to r.answerchoice.surveyid
     You can now say: "with: { choices: true }" or
     more refined

        with: {
          choices: {
            columns: {
              id: true,
              description: true,
            },
            orderBy: {
              surveypos: 'asc',
            },
          },
        },

     which will include, for each question, an array of
     answer choices as (id, description), sorted by surveypos.
  */
  surveyquestion: {
    choices: r.many.answerchoice({
      from: r.surveyquestion.id,
      to: r.answerchoice.surveyid,
    }),
  },
  // Adaptive survey relationships
  adaptiveSurvey: {
    questions: r.many.adaptiveQuestion({
      from: r.adaptiveSurvey.id,
      to: r.adaptiveQuestion.surveyId,
    }),

    attempts: r.many.surveyAttempt({
      from: r.adaptiveSurvey.id,
      to: r.surveyAttempt.surveyId,
    }),

    creator: r.one.user({
      from: r.adaptiveSurvey.createdBy,
      to: r.user.id,
    }),
  },

  // Adaptive question relationships
  adaptiveQuestion: {
    survey: r.one.adaptiveSurvey({
      from: r.adaptiveQuestion.surveyId,
      to: r.adaptiveSurvey.id,
    }),

    choices: r.many.adaptiveAnswer({
      from: r.adaptiveQuestion.id,
      to: r.adaptiveAnswer.questionId,
    }),
  },

  // Adaptive answer relationships
  adaptiveAnswer: {
    question: r.one.adaptiveQuestion({
      from: r.adaptiveAnswer.questionId,
      to: r.adaptiveQuestion.id,
    }),

    branch: r.one.branchRule({
      from: r.adaptiveAnswer.id,
      to: r.branchRule.answerId,
    }),
  },

  // Branching rule relationships
  branchRule: {
    answer: r.one.adaptiveAnswer({
      from: r.branchRule.answerId,
      to: r.adaptiveAnswer.id,
    }),

    nextQuestion: r.one.adaptiveQuestion({
      from: r.branchRule.nextQuestionId,
      to: r.adaptiveQuestion.id,
    }),
  },

  // Survey attempt relationships
  surveyAttempt: {
    survey: r.one.adaptiveSurvey({
      from: r.surveyAttempt.surveyId,
      to: r.adaptiveSurvey.id,
    }),

    participant: r.one.user({
      from: r.surveyAttempt.userId,
      to: r.user.id,
    }),

    currentQuestion: r.one.adaptiveQuestion({
      from: r.surveyAttempt.currentQuestionId,
      to: r.adaptiveQuestion.id,
    }),

    responses: r.many.surveyResponse({
      from: r.surveyAttempt.id,
      to: r.surveyResponse.attemptId,
    }),
  },

  // Survey response relationships
  surveyResponse: {
    attempt: r.one.surveyAttempt({
      from: r.surveyResponse.attemptId,
      to: r.surveyAttempt.id,
    }),

    question: r.one.adaptiveQuestion({
      from: r.surveyResponse.questionId,
      to: r.adaptiveQuestion.id,
    }),

    answer: r.one.adaptiveAnswer({
      from: r.surveyResponse.answerId,
      to: r.adaptiveAnswer.id,
    }),
  },
}));
