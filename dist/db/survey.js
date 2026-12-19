import { db } from './index.js';
import { adaptiveSurvey, adaptiveQuestion, adaptiveAnswer, branchRule, surveyAttempt, } from './schema.js';
import { validateSurvey } from '../lib/surveyValidation.js';
import { and, eq, count, max, inArray } from 'drizzle-orm';
export async function countSurveys() {
    const result = await db.select({ count: count() }).from(adaptiveSurvey);
    return result[0].count;
}
export async function listSurveys(page, limit) {
    const result = await db
        .select()
        .from(adaptiveSurvey)
        .orderBy(adaptiveSurvey.id)
        .limit(limit)
        .offset((page - 1) * limit);
    return result;
}
export async function listPublishedSurveys(page, limit) {
    const result = await db
        .select()
        .from(adaptiveSurvey)
        .where(eq(adaptiveSurvey.status, 'published'))
        .orderBy(adaptiveSurvey.id)
        .limit(limit)
        .offset((page - 1) * limit);
    return result;
}
export async function findSurveyById(id) {
    const result = await db
        .select()
        .from(adaptiveSurvey)
        .where(eq(adaptiveSurvey.id, id));
    return result[0];
}
export async function createSurvey(title, description, createdBy) {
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
export async function updateSurvey(id, values) {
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
export async function findSurveyQuestions(surveyId) {
    const result = await db
        .select()
        .from(adaptiveQuestion)
        .where(eq(adaptiveQuestion.surveyId, surveyId))
        .orderBy(adaptiveQuestion.position);
    return result;
}
export async function findAdaptiveQuestionById(id) {
    const result = await db
        .select()
        .from(adaptiveQuestion)
        .where(eq(adaptiveQuestion.id, id));
    return result[0];
}
export async function createAdaptiveQuestion(surveyId, question, description) {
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
            .select({
            position: max(adaptiveQuestion.position),
        })
            .from(adaptiveQuestion)
            .where(eq(adaptiveQuestion.surveyId, surveyId));
        const position = (result.position ?? -1) + 1;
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
export async function createAdaptiveAnswerChoices(questionId, choices) {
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
export async function findAdaptiveAnswerChoices(questionId) {
    const result = await db
        .select()
        .from(adaptiveAnswer)
        .where(eq(adaptiveAnswer.questionId, questionId))
        .orderBy(adaptiveAnswer.position);
    return result;
}
export async function countPublishedSurveys() {
    const result = await db
        .select({ count: count() })
        .from(adaptiveSurvey)
        .where(eq(adaptiveSurvey.status, 'published'));
    return result[0].count;
}
export async function updateAdaptiveQuestion(surveyId, questionId, values) {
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
            .where(and(eq(adaptiveQuestion.id, questionId), eq(adaptiveQuestion.surveyId, surveyId)))
            .returning();
        return result;
    });
}
export async function deleteAdaptiveQuestion(surveyId, questionId) {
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
            .where(and(eq(adaptiveQuestion.id, questionId), eq(adaptiveQuestion.surveyId, surveyId)));
        if (!question) {
            return undefined;
        }
        await tx
            .delete(branchRule)
            .where(eq(branchRule.nextQuestionId, questionId));
        const [result] = await tx
            .delete(adaptiveQuestion)
            .where(eq(adaptiveQuestion.id, questionId))
            .returning();
        return result;
    });
}
export async function findAdaptiveAnswerById(id) {
    const result = await db
        .select()
        .from(adaptiveAnswer)
        .where(eq(adaptiveAnswer.id, id));
    return result[0];
}
export async function updateAdaptiveAnswer(surveyId, answerId, description) {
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
            .where(and(eq(adaptiveAnswer.id, answerId), inArray(adaptiveAnswer.questionId, questionIds)))
            .returning();
        return result;
    });
}
export async function deleteAdaptiveAnswer(surveyId, answerId) {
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
            .where(and(eq(adaptiveAnswer.id, answerId), inArray(adaptiveAnswer.questionId, questionIds)))
            .returning();
        return result;
    });
}
export async function findBranchRule(answerId) {
    const result = await db
        .select()
        .from(branchRule)
        .where(eq(branchRule.answerId, answerId));
    return result[0];
}
export async function setBranchRule(surveyId, answerId, nextQuestionId) {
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
            .select({
            id: adaptiveAnswer.id,
            questionId: adaptiveAnswer.questionId,
        })
            .from(adaptiveAnswer)
            .innerJoin(adaptiveQuestion, eq(adaptiveAnswer.questionId, adaptiveQuestion.id))
            .where(and(eq(adaptiveAnswer.id, answerId), eq(adaptiveQuestion.surveyId, surveyId)));
        if (!answer) {
            return undefined;
        }
        if (nextQuestionId !== null) {
            const [nextQuestion] = await tx
                .select()
                .from(adaptiveQuestion)
                .where(and(eq(adaptiveQuestion.id, nextQuestionId), eq(adaptiveQuestion.surveyId, surveyId)));
            if (!nextQuestion) {
                return undefined;
            }
            if (nextQuestionId === answer.questionId) {
                return undefined;
            }
        }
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
export async function deleteBranchRule(surveyId, answerId) {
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
            .innerJoin(adaptiveQuestion, eq(adaptiveAnswer.questionId, adaptiveQuestion.id))
            .where(and(eq(adaptiveAnswer.id, answerId), eq(adaptiveQuestion.surveyId, surveyId)));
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
export async function findSurveyBranchRules(surveyId) {
    const result = await db
        .select({
        id: branchRule.id,
        answerId: branchRule.answerId,
        nextQuestionId: branchRule.nextQuestionId,
    })
        .from(branchRule)
        .innerJoin(adaptiveAnswer, eq(branchRule.answerId, adaptiveAnswer.id))
        .innerJoin(adaptiveQuestion, eq(adaptiveAnswer.questionId, adaptiveQuestion.id))
        .where(eq(adaptiveQuestion.surveyId, surveyId));
    return result;
}
export async function findCompleteSurvey(id) {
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
export async function deleteSurvey(id) {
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
        const [result] = await tx
            .delete(adaptiveSurvey)
            .where(eq(adaptiveSurvey.id, id))
            .returning();
        return result;
    });
}
export async function closeSurvey(id) {
    const [result] = await db
        .update(adaptiveSurvey)
        .set({
        status: 'closed',
        updatedAt: new Date(),
    })
        .where(and(eq(adaptiveSurvey.id, id), eq(adaptiveSurvey.status, 'published')))
        .returning();
    return result;
}
export async function publishSurvey(id) {
    return await db.transaction(async (tx) => {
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
        const validation = validateSurvey(definition);
        if (!validation.valid) {
            return {
                success: false,
                errors: validation.errors,
            };
        }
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
//# sourceMappingURL=survey.js.map