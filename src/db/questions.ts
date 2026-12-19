/*
 * Database access functions for questions, answer choices, and votes.
 * Abstracts drizzle-specific code away from route handlers.
 */
import { db } from './index.js';
import { surveyquestion, answerchoice, vote } from './schema.js';
import { and, eq, count } from 'drizzle-orm';
import { findUserById } from './users.js';

/**
 * count the number of questions in database
 *
 */
export async function countQuestions() {
  /* Implement this */
  const result = await db
    .select({
      count: count(),
    })
    .from(surveyquestion);

  return result[0].count;
}

/**
 * list questions in database
 * when listing questions limit by num qs per page
 * offset = page -1 * limit
 * ?ordering
 */
export async function listQuestions(page: number, limit: number) {
  /* Implement this */
  const result = await db
    .select()
    .from(surveyquestion)
    .orderBy(surveyquestion.id)
    .limit(limit)
    .offset((page - 1) * limit);

  return result;
}

/**
 * given question id return the correct question
 */
export async function findQuestionById(id: number) {
  /* Implement this */
  const result = await db
    .select()
    .from(surveyquestion)
    .orderBy(surveyquestion.id)
    .where(eq(surveyquestion.id, id));
  return result[0];
}

/**
 * create a question with question and description
 * asign id to question
 */
export async function createQuestion(question: string, description: string) {
  /* Implement this */
  const newQ = await db
    .insert(surveyquestion)
    .values({ question, description })
    .returning({ id: surveyquestion.id });
  return newQ[0].id;
}

/**
 * create answer choices from provided id
 */
export async function createAnswerChoices(surveyid: number, choices: string[]) {
  /* Implement this */
  const values = choices.map((choice, index) => ({
    description: choice,
    surveyid: surveyid,
    surveypos: index,
  }));

  const answers = await db.insert(answerchoice).values(values).returning();

  return answers;
}
/**
 * replace a question
 * ?change a question given an id?
 * update an existing survey question and replace its answer choices with a new set of choices.
 * update question
 */
export async function replaceQuestion(
  id: number,
  question: string,
  description: string,
  choices: string[],
) {
  /* Implement this */
  // Delete all existing votes associated with the question.
  return await db.transaction(async (tx) => {
    // Delete all existing votes associated with the question
    await tx.delete(vote).where(eq(vote.surveyid, id));

    // Delete old answer choices
    await tx.delete(answerchoice).where(eq(answerchoice.surveyid, id));

    // Update question and description
    const result = await tx
      .update(surveyquestion)
      .set({
        question,
        description,
      })
      .where(eq(surveyquestion.id, id))
      .returning();

    // Insert new answer choices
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
/**
 * delete a question with dependents
 * deletes question, votes, answer choices
 */
export async function deleteQuestionWithDependents(id: number) {
  /* Implement this */
  const found = await findQuestionById(id);
  if (!found) {
    return undefined;
  }
  // delete votes
  await db.delete(vote).where(eq(vote.surveyid, id));

  // delete answer choices
  await db.delete(answerchoice).where(eq(answerchoice.surveyid, id));

  // delete question
  const result = await db
    .delete(surveyquestion)
    .where(eq(surveyquestion.id, id))
    .returning();

  return result[0];
}

/**
 * delete user vote from question
 * userid and surveyid
 */
async function deleteUserVote(userid: number, surveyid: number) {
  /* Implement this */
  // find user and question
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

/**
 * insert vote
 * vote for answerid
 * surveyid
 * userid
 * replace previous
 */
export async function insertVote(
  answerchoiceid: number,
  surveyid: number,
  userid: number,
) {
  /* Implement this */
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

/**
 * find user vote
 * find what the user voted on that question
 */
export async function findUserVote(surveyid: number, userid: number) {
  /* Implement this */
  const result = await db
    .select()
    .from(vote)
    .where(and(eq(vote.userid, userid), eq(vote.surveyid, surveyid)));
  return result[0];
}

/**
 * get the vote results from the surveyid
 */
export async function getVoteResults(surveyid: number) {
  /* Implement this */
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
/**
 * find associated answer choices from the id
 */
export async function findAnswerChoicesById(surveyid: number) {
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
