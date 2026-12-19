import {
  pgTable,
  integer,
  boolean,
  text,
  timestamp,
  varchar,
  index,
  pgEnum,
  uniqueIndex,
  primaryKey,
  foreignKey,
} from 'drizzle-orm/pg-core';

// User management table for authentication and profile identity.
export const user = pgTable('users', {
  id: integer().primaryKey().generatedAlwaysAsIdentity(),
  username: varchar('username', { length: 64 }).notNull().unique(),
  password: text('password').notNull(),
  email: varchar('email', { length: 255 }).notNull().unique(),
  fullname: varchar('fullname', { length: 255 }).notNull(),
  admin: boolean('admin').default(false).notNull(),
  createdAt: timestamp('created_at', { withTimezone: false })
    .defaultNow()
    .notNull(),
});

export type User = typeof user.$inferSelect;
export type NewUser = typeof user.$inferInsert;

// Survey question table that stores question text and description
export const surveyquestion = pgTable('surveyquestion', {
  id: integer().primaryKey().generatedAlwaysAsIdentity(),
  question: varchar('question').notNull(),
  description: varchar('description').notNull(),
  createdAt: timestamp('created_at', { withTimezone: false })
    .defaultNow()
    .notNull(),
});

// Answer choice table.  For each question, there is a set of tuples
// (id, surveyid, description, surveypos)
// where surveypos = 0, 1, 2, ...
export const answerchoice = pgTable(
  'answerchoice',
  {
    id: integer().primaryKey().generatedAlwaysAsIdentity(),
    description: varchar('description').notNull(),
    surveyid: integer()
      .notNull()
      .references(() => surveyquestion.id),
    surveypos: integer().notNull(),
  },
  (table) => ({
    surveyidIdx: uniqueIndex('surveyid').on(table.id, table.surveyid),

    posInSurveyUnique: uniqueIndex('pos_in_survey').on(
      table.surveyid,
      table.surveypos,
    ),
  }),
);

// Junction table: user voted on survey with answerchoice
export const vote = pgTable(
  'vote',
  {
    answerchoiceid: integer('answerchoiceid').notNull(),
    userid: integer('userid').notNull(),
    surveyid: integer('surveyid').notNull(),
  },
  (table) => ({
    pk: primaryKey({
      columns: [table.answerchoiceid, table.userid, table.surveyid],
    }),

    isAUserIdx: index('is_a_user').on(table.userid),
    isASurveyquestionIdx: index('is_a_surveyquestion').on(table.surveyid),

    // answerchoice and survey must exist
    isAAnswerchoiceFk: foreignKey({
      name: 'is_a_answerchoice',
      columns: [table.answerchoiceid, table.surveyid],
      foreignColumns: [answerchoice.id, answerchoice.surveyid],
    }),

    // surveyquestion must exist
    isASurveyquestionFk: foreignKey({
      name: 'vote_surveyquestion_fk',
      columns: [table.surveyid],
      foreignColumns: [surveyquestion.id],
    }),

    // user must exist
    isAUserFk: foreignKey({
      name: 'vote_user_fk',
      columns: [table.userid],
      foreignColumns: [user.id],
    }),
  }),
);

// Adaptive survey status
export const surveyStatus = pgEnum('survey_status', [
  'draft',
  'published',
  'closed',
]);

// Survey attempt status
export const attemptStatus = pgEnum('attempt_status', [
  'in_progress',
  'completed',
]);

// Stores multi-question adaptive surveys
export const adaptiveSurvey = pgTable('adaptive_survey', {
  id: integer().primaryKey().generatedAlwaysAsIdentity(),

  title: varchar('title', { length: 255 }).notNull(),

  description: text('description').notNull(),

  createdBy: integer('created_by').references(() => user.id, {
    onDelete: 'set null',
  }),

  status: surveyStatus('status').default('draft').notNull(),

  createdAt: timestamp('created_at', { withTimezone: false })
    .defaultNow()
    .notNull(),

  updatedAt: timestamp('updated_at', { withTimezone: false })
    .defaultNow()
    .notNull(),
});

// Stores questions belonging to adaptive surveys
export const adaptiveQuestion = pgTable(
  'adaptive_question',
  {
    id: integer().primaryKey().generatedAlwaysAsIdentity(),

    surveyId: integer('survey_id')
      .notNull()
      .references(() => adaptiveSurvey.id, {
        onDelete: 'cascade',
      }),

    question: text('question').notNull(),

    description: text('description').default('').notNull(),

    position: integer('position').notNull(),
  },
  (table) => ({
    surveyIdx: index('adaptive_question_survey_idx').on(table.surveyId),

    uniquePosition: uniqueIndex('adaptive_question_position').on(
      table.surveyId,
      table.position,
    ),
  }),
);

// Stores answer choices for adaptive questions
export const adaptiveAnswer = pgTable(
  'adaptive_answer',
  {
    id: integer().primaryKey().generatedAlwaysAsIdentity(),

    questionId: integer('question_id')
      .notNull()
      .references(() => adaptiveQuestion.id, {
        onDelete: 'cascade',
      }),

    description: text('description').notNull(),

    position: integer('position').notNull(),
  },
  (table) => ({
    questionIdx: index('adaptive_answer_question_idx').on(table.questionId),

    uniquePosition: uniqueIndex('adaptive_answer_position').on(
      table.questionId,
      table.position,
    ),

    answerQuestionUnique: uniqueIndex('adaptive_answer_question_unique').on(
      table.id,
      table.questionId,
    ),
  }),
);

// Stores conditional branching rules
export const branchRule = pgTable('branch_rule', {
  id: integer().primaryKey().generatedAlwaysAsIdentity(),

  answerId: integer('answer_id')
    .notNull()
    .unique()
    .references(() => adaptiveAnswer.id, {
      onDelete: 'cascade',
    }),

  nextQuestionId: integer('next_question_id').references(
    () => adaptiveQuestion.id,
    {
      onDelete: 'restrict',
    },
  ),
});

// Tracks a user's progress through an adaptive survey
export const surveyAttempt = pgTable(
  'survey_attempt',
  {
    id: integer().primaryKey().generatedAlwaysAsIdentity(),

    surveyId: integer('survey_id')
      .notNull()
      .references(() => adaptiveSurvey.id, {
        onDelete: 'cascade',
      }),

    userId: integer('user_id')
      .notNull()
      .references(() => user.id, {
        onDelete: 'cascade',
      }),

    currentQuestionId: integer('current_question_id').references(
      () => adaptiveQuestion.id,
      {
        onDelete: 'restrict',
      },
    ),

    status: attemptStatus('status').default('in_progress').notNull(),

    startedAt: timestamp('started_at', { withTimezone: false })
      .defaultNow()
      .notNull(),

    completedAt: timestamp('completed_at', {
      withTimezone: false,
    }),
  },
  (table) => ({
    userIdx: index('survey_attempt_user_idx').on(table.userId),

    surveyIdx: index('survey_attempt_survey_idx').on(table.surveyId),

    uniqueUserSurvey: uniqueIndex('survey_attempt_user_survey').on(
      table.userId,
      table.surveyId,
    ),
  }),
);

// Stores individual responses within a survey attempt
export const surveyResponse = pgTable(
  'survey_response',
  {
    id: integer().primaryKey().generatedAlwaysAsIdentity(),

    attemptId: integer('attempt_id')
      .notNull()
      .references(() => surveyAttempt.id, {
        onDelete: 'cascade',
      }),

    questionId: integer('question_id')
      .notNull()
      .references(() => adaptiveQuestion.id),

    answerId: integer('answer_id').notNull(),

    sequence: integer('sequence').notNull(),

    answeredAt: timestamp('answered_at', { withTimezone: false })
      .defaultNow()
      .notNull(),
  },
  (table) => ({
    uniqueResponse: uniqueIndex('survey_response_unique').on(
      table.attemptId,
      table.questionId,
    ),

    uniqueSequence: uniqueIndex('survey_response_sequence').on(
      table.attemptId,
      table.sequence,
    ),

    answerQuestionFk: foreignKey({
      name: 'survey_response_answer_question_fk',
      columns: [table.answerId, table.questionId],
      foreignColumns: [adaptiveAnswer.id, adaptiveAnswer.questionId],
    }),

    attemptIdx: index('survey_response_attempt_idx').on(table.attemptId),
  }),
);

export type AdaptiveSurvey = typeof adaptiveSurvey.$inferSelect;
export type NewAdaptiveSurvey = typeof adaptiveSurvey.$inferInsert;

export type AdaptiveQuestion = typeof adaptiveQuestion.$inferSelect;
export type NewAdaptiveQuestion = typeof adaptiveQuestion.$inferInsert;

export type AdaptiveAnswer = typeof adaptiveAnswer.$inferSelect;
export type NewAdaptiveAnswer = typeof adaptiveAnswer.$inferInsert;

export type BranchRule = typeof branchRule.$inferSelect;
export type NewBranchRule = typeof branchRule.$inferInsert;

export type SurveyAttempt = typeof surveyAttempt.$inferSelect;
export type NewSurveyAttempt = typeof surveyAttempt.$inferInsert;

export type SurveyResponse = typeof surveyResponse.$inferSelect;
export type NewSurveyResponse = typeof surveyResponse.$inferInsert;
