import { db } from './index.js';
import { adaptiveSurvey, surveyAttempt, surveyResponse } from './schema.js';
import { and, eq, count } from 'drizzle-orm';
import { findCompleteSurvey } from './survey.js';
import { getFirstQuestion, getQuestionById, getNextQuestion, } from '../lib/branching.js';
export async function findSurveyAttemptById(attemptId, userId) {
    const result = await db
        .select()
        .from(surveyAttempt)
        .where(and(eq(surveyAttempt.id, attemptId), eq(surveyAttempt.userId, userId)));
    return result[0];
}
export async function findUserSurveyAttempt(surveyId, userId) {
    const result = await db
        .select()
        .from(surveyAttempt)
        .where(and(eq(surveyAttempt.surveyId, surveyId), eq(surveyAttempt.userId, userId)));
    return result[0];
}
export async function listUserAttempts(userId) {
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
export async function startSurvey(surveyId, userId) {
    return await db.transaction(async (tx) => {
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
        const [existingAttempt] = await tx
            .select()
            .from(surveyAttempt)
            .where(and(eq(surveyAttempt.surveyId, surveyId), eq(surveyAttempt.userId, userId)));
        if (existingAttempt) {
            return {
                success: true,
                attempt: existingAttempt,
                resumed: existingAttempt.status === 'in_progress',
            };
        }
        if (survey.status !== 'published') {
            return {
                success: false,
                error: 'Survey is not available',
            };
        }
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
        const firstQuestion = getFirstQuestion(definition);
        if (!firstQuestion) {
            return {
                success: false,
                error: 'Survey contains no questions',
            };
        }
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
export async function getCurrentQuestion(attemptId, userId) {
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
            choices: question.choices.map((choice) => ({
                id: choice.id,
                description: choice.description,
            })),
        },
    };
}
export async function findAttemptResponses(attemptId, userId) {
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
export async function submitSurveyAnswer(attemptId, userId, questionId, answerId) {
    return await db.transaction(async (tx) => {
        const [attempt] = await tx
            .select()
            .from(surveyAttempt)
            .where(and(eq(surveyAttempt.id, attemptId), eq(surveyAttempt.userId, userId)))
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
        if (attempt.currentQuestionId !== questionId) {
            return {
                success: false,
                error: 'This is not the current question',
            };
        }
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
        const currentQuestion = getQuestionById(definition, questionId);
        if (!currentQuestion) {
            return {
                success: false,
                error: 'Question not found',
            };
        }
        const answer = currentQuestion.choices.find((choice) => choice.id === answerId);
        if (!answer) {
            return {
                success: false,
                error: 'Invalid answer choice',
            };
        }
        const nextQuestion = getNextQuestion(definition, questionId, answerId);
        const [responseCount] = await tx
            .select({ count: count() })
            .from(surveyResponse)
            .where(eq(surveyResponse.attemptId, attemptId));
        const sequence = responseCount.count;
        await tx.insert(surveyResponse).values({
            attemptId,
            questionId,
            answerId,
            sequence,
        });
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
export async function getSurveyAttempts(surveyId) {
    const result = await db
        .select()
        .from(surveyAttempt)
        .where(eq(surveyAttempt.surveyId, surveyId))
        .orderBy(surveyAttempt.id);
    return result;
}
//# sourceMappingURL=surveyResponse.js.map