/*
 * Database access functions for adaptive survey
 * attempts, responses, and user progress.
 */

import { db } from './index.js';

import { adaptiveSurvey, surveyAttempt, surveyResponse } from './schema.js';

import { and, eq, count } from 'drizzle-orm';

import { findCompleteSurvey } from './survey.js';

import {
  getFirstQuestion,
  getQuestionById,
  getNextQuestion,
} from '../lib/branching.js';

/**
 * Find a survey attempt belonging to a specific user.
 */
export async function findSurveyAttemptById(attemptId: number, userId: number) {
  const result = await db
    .select()
    .from(surveyAttempt)
    .where(
      and(eq(surveyAttempt.id, attemptId), eq(surveyAttempt.userId, userId)),
    );

  return result[0];
}

/**
 * Find an existing user attempt for a survey.
 */
export async function findUserSurveyAttempt(surveyId: number, userId: number) {
  const result = await db
    .select()
    .from(surveyAttempt)
    .where(
      and(
        eq(surveyAttempt.surveyId, surveyId),
        eq(surveyAttempt.userId, userId),
      ),
    );

  return result[0];
}

/**
 * Retrieve a user's survey history.
 */
export async function listUserAttempts(userId: number) {
  const result = await db
    .select({
      id: surveyAttempt.id,
      surveyId: surveyAttempt.surveyId,
      title: adaptiveSurvey.title,
      status: surveyAttempt.status,
      currentQuestionId: surveyAttempt.currentQuestionId,
      startedAt: surveyAttempt.startedAt,
      completedAt: surveyAttempt.completedAt,
    })
    .from(surveyAttempt)
    .innerJoin(adaptiveSurvey, eq(surveyAttempt.surveyId, adaptiveSurvey.id))
    .where(eq(surveyAttempt.userId, userId))
    .orderBy(surveyAttempt.id);

  return result;
}

/**
 * Start a survey or resume an existing attempt.
 */
export async function startSurvey(surveyId: number, userId: number) {
  return await db.transaction(async (tx) => {
    // Lock the survey while creating the attempt.
    const [survey] = await tx
      .select()
      .from(adaptiveSurvey)
      .where(eq(adaptiveSurvey.id, surveyId))
      .for('update');

    if (!survey) {
      return {
        success: false,
        error: 'Survey does not exist',
      };
    }

    // Check for an existing attempt.
    const [existingAttempt] = await tx
      .select()
      .from(surveyAttempt)
      .where(
        and(
          eq(surveyAttempt.surveyId, surveyId),
          eq(surveyAttempt.userId, userId),
        ),
      );

    if (existingAttempt) {
      return {
        success: true,
        attempt: existingAttempt,
        resumed: existingAttempt.status === 'in_progress',
      };
    }

    // New attempts require a published survey.
    if (survey.status !== 'published') {
      return {
        success: false,
        error: 'Survey is not available',
      };
    }

    // Retrieve the survey definition.
    const definition = await tx.query.adaptiveSurvey.findFirst({
      where: {
        id: surveyId,
      },
      with: {
        questions: {
          orderBy: {
            position: 'asc',
          },
          with: {
            choices: {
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
        error: 'Survey definition not found',
      };
    }

    // Determine the first question.
    const firstQuestion = getFirstQuestion(definition);

    if (!firstQuestion) {
      return {
        success: false,
        error: 'Survey contains no questions',
      };
    }

    // Create the attempt.
    const [attempt] = await tx
      .insert(surveyAttempt)
      .values({
        surveyId,
        userId,
        currentQuestionId: firstQuestion.id,
        status: 'in_progress',
      })
      .returning();

    return {
      success: true,
      attempt,
      resumed: false,
    };
  });
}

/**
 * Retrieve the current question in an attempt.
 */
export async function getCurrentQuestion(attemptId: number, userId: number) {
  const attempt = await findSurveyAttemptById(attemptId, userId);

  if (!attempt) {
    return {
      success: false,
      error: 'Survey attempt not found',
    };
  }

  if (attempt.status === 'completed') {
    return {
      success: true,
      completed: true,
      question: null,
    };
  }

  if (attempt.currentQuestionId === null) {
    return {
      success: false,
      error: 'Attempt has no current question',
    };
  }

  const definition = await findCompleteSurvey(attempt.surveyId);

  if (!definition) {
    return {
      success: false,
      error: 'Survey definition not found',
    };
  }

  const question = getQuestionById(definition, attempt.currentQuestionId);

  if (!question) {
    return {
      success: false,
      error: 'Current question not found',
    };
  }

  return {
    success: true,
    completed: false,
    question: {
      id: question.id,
      question: question.question,
      position: question.position,

      // Do not expose internal branching rules.
      choices: question.choices.map((choice) => ({
        id: choice.id,
        description: choice.description,
      })),
    },
  };
}

/**
 * Retrieve all submitted answers for an attempt.
 */
export async function findAttemptResponses(attemptId: number, userId: number) {
  const attempt = await findSurveyAttemptById(attemptId, userId);

  if (!attempt) {
    return undefined;
  }

  const result = await db
    .select()
    .from(surveyResponse)
    .where(eq(surveyResponse.attemptId, attemptId))
    .orderBy(surveyResponse.sequence);

  return result;
}

/**
 * Submit an answer and advance the survey attempt.
 */
export async function submitSurveyAnswer(
  attemptId: number,
  userId: number,
  questionId: number,
  answerId: number,
) {
  return await db.transaction(async (tx) => {
    // Lock this attempt to prevent concurrent submissions.
    const [attempt] = await tx
      .select()
      .from(surveyAttempt)
      .where(
        and(eq(surveyAttempt.id, attemptId), eq(surveyAttempt.userId, userId)),
      )
      .for('update');

    if (!attempt) {
      return {
        success: false,
        error: 'Survey attempt not found',
      };
    }

    if (attempt.status === 'completed') {
      return {
        success: false,
        error: 'Survey has already been completed',
      };
    }

    // Users may only answer their current question.
    if (attempt.currentQuestionId !== questionId) {
      return {
        success: false,
        error: 'This is not the current question',
      };
    }

    // Retrieve the complete survey.
    const definition = await tx.query.adaptiveSurvey.findFirst({
      where: {
        id: attempt.surveyId,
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
        error: 'Survey definition not found',
      };
    }

    // Verify the current question.
    const currentQuestion = getQuestionById(definition, questionId);

    if (!currentQuestion) {
      return {
        success: false,
        error: 'Question not found',
      };
    }

    // Verify that the answer belongs to this question.
    const answer = currentQuestion.choices.find(
      (choice) => choice.id === answerId,
    );

    if (!answer) {
      return {
        success: false,
        error: 'Invalid answer choice',
      };
    }

    // Determine the next question.
    const nextQuestion = getNextQuestion(definition, questionId, answerId);

    // Determine the next response sequence number.
    const [responseCount] = await tx
      .select({ count: count() })
      .from(surveyResponse)
      .where(eq(surveyResponse.attemptId, attemptId));

    const sequence = responseCount.count;

    // Save the selected answer.
    await tx.insert(surveyResponse).values({
      attemptId,
      questionId,
      answerId,
      sequence,
    });

    // If there is no next question,
    // mark the attempt as completed.
    if (nextQuestion === null) {
      const [completedAttempt] = await tx
        .update(surveyAttempt)
        .set({
          status: 'completed',
          currentQuestionId: null,
          completedAt: new Date(),
        })
        .where(eq(surveyAttempt.id, attemptId))
        .returning();

      return {
        success: true,
        completed: true,
        attempt: completedAttempt,
        nextQuestion: null,
      };
    }

    // Otherwise, update the current question.
    const [updatedAttempt] = await tx
      .update(surveyAttempt)
      .set({
        currentQuestionId: nextQuestion.id,
      })
      .where(eq(surveyAttempt.id, attemptId))
      .returning();

    return {
      success: true,
      completed: false,
      attempt: updatedAttempt,
      nextQuestion: {
        id: nextQuestion.id,
        question: nextQuestion.question,
        position: nextQuestion.position,

        choices: nextQuestion.choices.map((choice) => ({
          id: choice.id,
          description: choice.description,
        })),
      },
    };
  });
}

/**
 * Retrieve all attempts associated with a survey.
 * This should only be exposed through admin routes.
 */
export async function getSurveyAttempts(surveyId: number) {
  const result = await db
    .select()
    .from(surveyAttempt)
    .where(eq(surveyAttempt.surveyId, surveyId))
    .orderBy(surveyAttempt.id);

  return result;
}
