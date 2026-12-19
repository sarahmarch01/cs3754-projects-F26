/*
 * Database access functions for adaptive surveys,
 * questions, answer choices, and branching rules.
 */

import { db } from './index.js';

import {
  adaptiveSurvey,
  adaptiveQuestion,
  adaptiveAnswer,
  branchRule,
  surveyAttempt,
} from './schema.js';

import { validateSurvey } from '../lib/surveyValidation.js';
import { and, eq, count, max, inArray } from 'drizzle-orm';

/**
 * count num of current adapt surveys
 */
export async function countSurveys() {
  const result = await db.select({ count: count() }).from(adaptiveSurvey);

  return result[0].count;
}

/**
 * list all surveys and status
 */
export async function listSurveys(page: number, limit: number) {
  const result = await db
    .select()
    .from(adaptiveSurvey)
    .orderBy(adaptiveSurvey.id)
    .limit(limit)
    .offset((page - 1) * limit);

  return result;
}

/**
 * list surveys available to users
 */
export async function listPublishedSurveys(page: number, limit: number) {
  const result = await db
    .select()
    .from(adaptiveSurvey)
    .where(eq(adaptiveSurvey.status, 'published'))
    .orderBy(adaptiveSurvey.id)
    .limit(limit)
    .offset((page - 1) * limit);

  return result;
}

/**
 * find survey by id
 */
export async function findSurveyById(id: number) {
  const result = await db
    .select()
    .from(adaptiveSurvey)
    .where(eq(adaptiveSurvey.id, id));

  return result[0];
}

/**
 * create survey
 */
export async function createSurvey(
  title: string,
  description: string,
  createdBy: number,
) {
  const result = await db
    .insert(adaptiveSurvey)
    .values({
      title,
      description,
      createdBy,
      status: 'draft',
    })
    .returning({ id: adaptiveSurvey.id });

  return result[0].id;
}

/**
 * edit survey/update survey
 */
export async function updateSurvey(
  id: number,
  values: {
    title?: string;
    description?: string;
  },
) {
  const result = await db
    .update(adaptiveSurvey)
    .set({
      ...values,
      updatedAt: new Date(),
    })
    .where(and(eq(adaptiveSurvey.id, id), eq(adaptiveSurvey.status, 'draft')))
    .returning();

  return result[0];
}

/**
 * edit survey status
 */

/**
 * all questions for survey
 */
export async function findSurveyQuestions(surveyId: number) {
  const result = await db
    .select()
    .from(adaptiveQuestion)
    .where(eq(adaptiveQuestion.surveyId, surveyId))
    .orderBy(adaptiveQuestion.position);

  return result;
}

/**
 * find adapt question by id
 */
export async function findAdaptiveQuestionById(id: number) {
  const result = await db
    .select()
    .from(adaptiveQuestion)
    .where(eq(adaptiveQuestion.id, id));

  return result[0];
}

/**
 * add question to survey
 */
export async function createAdaptiveQuestion(
  surveyId: number,
  question: string,
  description: string,
) {
  return await db.transaction(async (tx) => {
    const [survey] = await tx
      .select()
      .from(adaptiveSurvey)
      .where(eq(adaptiveSurvey.id, surveyId))
      .for('update');

    if (!survey || survey.status !== 'draft') {
      return undefined;
    }

    // Find the highest existing question position
    const [result] = await tx
      .select({
        position: max(adaptiveQuestion.position),
      })
      .from(adaptiveQuestion)
      .where(eq(adaptiveQuestion.surveyId, surveyId));

    const position = (result.position ?? -1) + 1;

    // Insert the new question
    const [newQuestion] = await tx
      .insert(adaptiveQuestion)
      .values({
        surveyId,
        question,
        description,
        position,
      })
      .returning();

    return newQuestion;
  });
}

/**
 * create answer choices for adaptive questions
 */
export async function createAdaptiveAnswerChoices(
  questionId: number,
  choices: string[],
) {
  if (choices.length === 0) {
    return [];
  }

  return await db.transaction(async (tx) => {
    const [question] = await tx
      .select()
      .from(adaptiveQuestion)
      .where(eq(adaptiveQuestion.id, questionId));

    if (!question) {
      return undefined;
    }

    const [survey] = await tx
      .select()
      .from(adaptiveSurvey)
      .where(eq(adaptiveSurvey.id, question.surveyId))
      .for('update');

    if (!survey || survey.status !== 'draft') {
      return undefined;
    }

    const [existing] = await tx
      .select({
        position: max(adaptiveAnswer.position),
      })
      .from(adaptiveAnswer)
      .where(eq(adaptiveAnswer.questionId, questionId));

    const start = (existing.position ?? -1) + 1;

    const values = choices.map((choice, index) => ({
      questionId,
      description: choice,
      position: start + index,
    }));

    return await tx.insert(adaptiveAnswer).values(values).returning();
  });
}

/**
 * get all answer choices fora question
 */
export async function findAdaptiveAnswerChoices(questionId: number) {
  const result = await db
    .select()
    .from(adaptiveAnswer)
    .where(eq(adaptiveAnswer.questionId, questionId))
    .orderBy(adaptiveAnswer.position);

  return result;
}
/**
 * Count published adaptive surveys.
 */
export async function countPublishedSurveys() {
  const result = await db
    .select({ count: count() })
    .from(adaptiveSurvey)
    .where(eq(adaptiveSurvey.status, 'published'));

  return result[0].count;
}

/**
 * Update a question belonging to a draft survey.
 */
export async function updateAdaptiveQuestion(
  surveyId: number,
  questionId: number,
  values: {
    question?: string;
    description?: string;
  },
) {
  return await db.transaction(async (tx) => {
    const [survey] = await tx
      .select()
      .from(adaptiveSurvey)
      .where(eq(adaptiveSurvey.id, surveyId))
      .for('update');

    if (!survey || survey.status !== 'draft') {
      return undefined;
    }

    const [result] = await tx
      .update(adaptiveQuestion)
      .set(values)
      .where(
        and(
          eq(adaptiveQuestion.id, questionId),
          eq(adaptiveQuestion.surveyId, surveyId),
        ),
      )
      .returning();

    return result;
  });
}

/**
 * Delete a question and its associated branching rules.
 */
export async function deleteAdaptiveQuestion(
  surveyId: number,
  questionId: number,
) {
  return await db.transaction(async (tx) => {
    const [survey] = await tx
      .select()
      .from(adaptiveSurvey)
      .where(eq(adaptiveSurvey.id, surveyId))
      .for('update');

    if (!survey || survey.status !== 'draft') {
      return undefined;
    }

    const [question] = await tx
      .select()
      .from(adaptiveQuestion)
      .where(
        and(
          eq(adaptiveQuestion.id, questionId),
          eq(adaptiveQuestion.surveyId, surveyId),
        ),
      );

    if (!question) {
      return undefined;
    }

    // Remove rules pointing to this question.
    await tx
      .delete(branchRule)
      .where(eq(branchRule.nextQuestionId, questionId));

    // Delete the question.
    // Its answer choices and outgoing rules cascade.
    const [result] = await tx
      .delete(adaptiveQuestion)
      .where(eq(adaptiveQuestion.id, questionId))
      .returning();

    return result;
  });
}

/**
 * Find an adaptive answer choice by ID.
 */
export async function findAdaptiveAnswerById(id: number) {
  const result = await db
    .select()
    .from(adaptiveAnswer)
    .where(eq(adaptiveAnswer.id, id));

  return result[0];
}

/**
 * Update an adaptive answer choice.
 */
export async function updateAdaptiveAnswer(
  surveyId: number,
  answerId: number,
  description: string,
) {
  return await db.transaction(async (tx) => {
    const [survey] = await tx
      .select()
      .from(adaptiveSurvey)
      .where(eq(adaptiveSurvey.id, surveyId))
      .for('update');

    if (!survey || survey.status !== 'draft') {
      return undefined;
    }

    const questions = await tx
      .select({ id: adaptiveQuestion.id })
      .from(adaptiveQuestion)
      .where(eq(adaptiveQuestion.surveyId, surveyId));

    const questionIds = questions.map((q) => q.id);

    if (questionIds.length === 0) {
      return undefined;
    }

    const [result] = await tx
      .update(adaptiveAnswer)
      .set({ description })
      .where(
        and(
          eq(adaptiveAnswer.id, answerId),
          inArray(adaptiveAnswer.questionId, questionIds),
        ),
      )
      .returning();

    return result;
  });
}

/**
 * Delete an adaptive answer choice.
 */
export async function deleteAdaptiveAnswer(surveyId: number, answerId: number) {
  return await db.transaction(async (tx) => {
    const [survey] = await tx
      .select()
      .from(adaptiveSurvey)
      .where(eq(adaptiveSurvey.id, surveyId))
      .for('update');

    if (!survey || survey.status !== 'draft') {
      return undefined;
    }

    const questions = await tx
      .select({ id: adaptiveQuestion.id })
      .from(adaptiveQuestion)
      .where(eq(adaptiveQuestion.surveyId, surveyId));

    const questionIds = questions.map((q) => q.id);

    if (questionIds.length === 0) {
      return undefined;
    }

    const [result] = await tx
      .delete(adaptiveAnswer)
      .where(
        and(
          eq(adaptiveAnswer.id, answerId),
          inArray(adaptiveAnswer.questionId, questionIds),
        ),
      )
      .returning();

    return result;
  });
}

/**
 * Find the branching rule associated with an answer.
 */
export async function findBranchRule(answerId: number) {
  const result = await db
    .select()
    .from(branchRule)
    .where(eq(branchRule.answerId, answerId));

  return result[0];
}

/**
 * Create or update the branching rule for an answer.
 */
export async function setBranchRule(
  surveyId: number,
  answerId: number,
  nextQuestionId: number | null,
) {
  return await db.transaction(async (tx) => {
    const [survey] = await tx
      .select()
      .from(adaptiveSurvey)
      .where(eq(adaptiveSurvey.id, surveyId))
      .for('update');

    if (!survey || survey.status !== 'draft') {
      return undefined;
    }

    // Verify that the answer belongs to this survey.
    const [answer] = await tx
      .select({
        id: adaptiveAnswer.id,
        questionId: adaptiveAnswer.questionId,
      })
      .from(adaptiveAnswer)
      .innerJoin(
        adaptiveQuestion,
        eq(adaptiveAnswer.questionId, adaptiveQuestion.id),
      )
      .where(
        and(
          eq(adaptiveAnswer.id, answerId),
          eq(adaptiveQuestion.surveyId, surveyId),
        ),
      );

    if (!answer) {
      return undefined;
    }

    // Validate the destination question.
    if (nextQuestionId !== null) {
      const [nextQuestion] = await tx
        .select()
        .from(adaptiveQuestion)
        .where(
          and(
            eq(adaptiveQuestion.id, nextQuestionId),
            eq(adaptiveQuestion.surveyId, surveyId),
          ),
        );

      if (!nextQuestion) {
        return undefined;
      }

      // Prevent a question from pointing to itself.
      if (nextQuestionId === answer.questionId) {
        return undefined;
      }
    }

    // Insert a new rule or update the existing rule.
    const [result] = await tx
      .insert(branchRule)
      .values({
        answerId,
        nextQuestionId,
      })
      .onConflictDoUpdate({
        target: branchRule.answerId,
        set: { nextQuestionId },
      })
      .returning();

    return result;
  });
}

/**
 * Remove a branching rule and restore default navigation.
 */
export async function deleteBranchRule(surveyId: number, answerId: number) {
  return await db.transaction(async (tx) => {
    const [survey] = await tx
      .select()
      .from(adaptiveSurvey)
      .where(eq(adaptiveSurvey.id, surveyId))
      .for('update');

    if (!survey || survey.status !== 'draft') {
      return undefined;
    }

    const [answer] = await tx
      .select({ id: adaptiveAnswer.id })
      .from(adaptiveAnswer)
      .innerJoin(
        adaptiveQuestion,
        eq(adaptiveAnswer.questionId, adaptiveQuestion.id),
      )
      .where(
        and(
          eq(adaptiveAnswer.id, answerId),
          eq(adaptiveQuestion.surveyId, surveyId),
        ),
      );

    if (!answer) {
      return undefined;
    }

    const [result] = await tx
      .delete(branchRule)
      .where(eq(branchRule.answerId, answerId))
      .returning();

    return result;
  });
}

/**
 * Retrieve all branching rules belonging to a survey.
 */
export async function findSurveyBranchRules(surveyId: number) {
  const result = await db
    .select({
      id: branchRule.id,
      answerId: branchRule.answerId,
      nextQuestionId: branchRule.nextQuestionId,
    })
    .from(branchRule)
    .innerJoin(adaptiveAnswer, eq(branchRule.answerId, adaptiveAnswer.id))
    .innerJoin(
      adaptiveQuestion,
      eq(adaptiveAnswer.questionId, adaptiveQuestion.id),
    )
    .where(eq(adaptiveQuestion.surveyId, surveyId));

  return result;
}

/**
 * Retrieve a complete adaptive survey definition.
 */
export async function findCompleteSurvey(id: number) {
  return await db.query.adaptiveSurvey.findFirst({
    where: {
      id: id,
    },
    with: {
      questions: {
        orderBy: {
          position: 'asc',
        },
        with: {
          choices: {
            orderBy: {
              position: 'asc',
            },
            with: {
              branch: true,
            },
          },
        },
      },
    },
  });
}

/**
 * Delete a draft survey with no existing attempts.
 */
export async function deleteSurvey(id: number) {
  return await db.transaction(async (tx) => {
    const [survey] = await tx
      .select()
      .from(adaptiveSurvey)
      .where(eq(adaptiveSurvey.id, id))
      .for('update');

    if (!survey || survey.status !== 'draft') {
      return undefined;
    }

    const [attempts] = await tx
      .select({ count: count() })
      .from(surveyAttempt)
      .where(eq(surveyAttempt.surveyId, id));

    if (attempts.count > 0) {
      return undefined;
    }

    const questions = await tx
      .select({ id: adaptiveQuestion.id })
      .from(adaptiveQuestion)
      .where(eq(adaptiveQuestion.surveyId, id));

    const questionIds = questions.map((q) => q.id);

    if (questionIds.length > 0) {
      // Remove rules referencing these questions.
      await tx
        .delete(branchRule)
        .where(inArray(branchRule.nextQuestionId, questionIds));

      const answers = await tx
        .select({ id: adaptiveAnswer.id })
        .from(adaptiveAnswer)
        .where(inArray(adaptiveAnswer.questionId, questionIds));

      const answerIds = answers.map((a) => a.id);

      if (answerIds.length > 0) {
        await tx
          .delete(branchRule)
          .where(inArray(branchRule.answerId, answerIds));
      }
    }

    // Questions and answers are removed through cascading deletes.
    const [result] = await tx
      .delete(adaptiveSurvey)
      .where(eq(adaptiveSurvey.id, id))
      .returning();

    return result;
  });
}

/**
 * Close a published survey.
 */
export async function closeSurvey(id: number) {
  const [result] = await db
    .update(adaptiveSurvey)
    .set({
      status: 'closed',
      updatedAt: new Date(),
    })
    .where(
      and(eq(adaptiveSurvey.id, id), eq(adaptiveSurvey.status, 'published')),
    )
    .returning();

  return result;
}

/**
 * Validate and publish an adaptive survey.
 */
export async function publishSurvey(id: number) {
  return await db.transaction(async (tx) => {
    // Lock the survey during validation and publishing.
    const [survey] = await tx
      .select()
      .from(adaptiveSurvey)
      .where(eq(adaptiveSurvey.id, id))
      .for('update');

    if (!survey) {
      return {
        success: false,
        errors: ['Survey does not exist'],
      };
    }

    if (survey.status !== 'draft') {
      return {
        success: false,
        errors: ['Only draft surveys can be published'],
      };
    }

    // Retrieve the complete survey definition.
    const definition = await tx.query.adaptiveSurvey.findFirst({
      where: {
        id: id,
      },
      with: {
        questions: {
          orderBy: {
            position: 'asc',
          },
          with: {
            choices: {
              orderBy: {
                position: 'asc',
              },
              with: {
                branch: true,
              },
            },
          },
        },
      },
    });

    if (!definition) {
      return {
        success: false,
        errors: ['Survey definition could not be retrieved'],
      };
    }

    // Validate the branching graph.
    const validation = validateSurvey(definition);

    if (!validation.valid) {
      return {
        success: false,
        errors: validation.errors,
      };
    }

    // Publish the validated survey.
    const [publishedSurvey] = await tx
      .update(adaptiveSurvey)
      .set({
        status: 'published',
        updatedAt: new Date(),
      })
      .where(eq(adaptiveSurvey.id, id))
      .returning();

    return {
      success: true,
      errors: [],
      survey: publishedSurvey,
    };
  });
}
