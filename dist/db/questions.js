import { db } from './index.js';
import { surveyquestion, answerchoice, vote } from './schema.js';
import { and, eq, count } from 'drizzle-orm';
import { findUserById } from './users.js';
export async function countQuestions() {
    const result = await db
        .select({
        count: count(),
    })
        .from(surveyquestion);
    return result[0].count;
}
export async function listQuestions(page, limit) {
    const result = await db
        .select()
        .from(surveyquestion)
        .orderBy(surveyquestion.id)
        .limit(limit)
        .offset((page - 1) * limit);
    return result;
}
export async function findQuestionById(id) {
    const result = await db
        .select()
        .from(surveyquestion)
        .orderBy(surveyquestion.id)
        .where(eq(surveyquestion.id, id));
    return result[0];
}
export async function createQuestion(question, description) {
    const newQ = await db
        .insert(surveyquestion)
        .values({ question, description })
        .returning({ id: surveyquestion.id });
    return newQ[0].id;
}
export async function createAnswerChoices(surveyid, choices) {
    const values = choices.map((choice, index) => ({
        description: choice,
        surveyid: surveyid,
        surveypos: index,
    }));
    const answers = await db.insert(answerchoice).values(values).returning();
    return answers;
}
export async function replaceQuestion(id, question, description, choices) {
    return await db.transaction(async (tx) => {
        await tx.delete(vote).where(eq(vote.surveyid, id));
        await tx.delete(answerchoice).where(eq(answerchoice.surveyid, id));
        const result = await tx
            .update(surveyquestion)
            .set({
            question,
            description,
        })
            .where(eq(surveyquestion.id, id))
            .returning();
        if (choices.length > 0) {
            const values = choices.map((choice, index) => ({
                description: choice,
                surveyid: id,
                surveypos: index,
            }));
            await tx.insert(answerchoice).values(values);
        }
        return result[0];
    });
}
export async function deleteQuestionWithDependents(id) {
    const found = await findQuestionById(id);
    if (!found) {
        return undefined;
    }
    await db.delete(vote).where(eq(vote.surveyid, id));
    await db.delete(answerchoice).where(eq(answerchoice.surveyid, id));
    const result = await db
        .delete(surveyquestion)
        .where(eq(surveyquestion.id, id))
        .returning();
    return result[0];
}
async function deleteUserVote(userid, surveyid) {
    const foundUser = await findUserById(userid);
    if (!foundUser) {
        return undefined;
    }
    const foundQ = await findQuestionById(surveyid);
    if (!foundQ) {
        return undefined;
    }
    const result = await db
        .delete(vote)
        .where(and(eq(vote.userid, userid), eq(vote.surveyid, surveyid)))
        .returning();
    return result[0];
}
export async function insertVote(answerchoiceid, surveyid, userid) {
    await deleteUserVote(userid, surveyid);
    const result = await db
        .insert(vote)
        .values({
        answerchoiceid,
        surveyid,
        userid,
    })
        .returning();
    return result[0];
}
export async function findUserVote(surveyid, userid) {
    const result = await db
        .select()
        .from(vote)
        .where(and(eq(vote.userid, userid), eq(vote.surveyid, surveyid)));
    return result[0];
}
export async function getVoteResults(surveyid) {
    const result = await db
        .select({
        choice: vote.answerchoiceid,
        count: count(),
    })
        .from(vote)
        .where(eq(vote.surveyid, surveyid))
        .groupBy(vote.answerchoiceid);
    return result;
}
export async function findAnswerChoicesById(surveyid) {
    const result = await db
        .select({
        id: answerchoice.id,
        description: answerchoice.description,
    })
        .from(answerchoice)
        .where(eq(answerchoice.surveyid, surveyid))
        .orderBy(answerchoice.surveypos);
    return result;
}
//# sourceMappingURL=questions.js.map