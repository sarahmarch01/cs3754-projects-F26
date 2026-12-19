/*
 * Conditional branching logic for adaptive surveys.
 *
 * Represents an answer choice and its optional branching rule.
 */
export interface BranchingAnswer {
  id: number;
  description: string;
  branch?: {
    nextQuestionId: number | null;
  } | null;
}

/**
 *  a question in an adaptive survey.
 */
export interface BranchingQuestion {
  id: number;
  position: number;
  question: string;
  choices: BranchingAnswer[];
}

/**
 *  the structure of an adaptive survey.
 */
export interface SurveyDefinition {
  id: number;
  questions: BranchingQuestion[];
}

/**
 * get questions in their default order.
 */
export function getOrderedQuestions(
  survey: SurveyDefinition,
): BranchingQuestion[] {
  return [...survey.questions].sort((a, b) => a.position - b.position);
}

/**
 * Find the starting question of a survey.
 */
export function getFirstQuestion(
  survey: SurveyDefinition,
): BranchingQuestion | null {
  const questions = getOrderedQuestions(survey);

  return questions[0] ?? null;
}

/**
 * Find a question belonging to the survey.
 */
export function getQuestionById(
  survey: SurveyDefinition,
  questionId: number,
): BranchingQuestion | undefined {
  return survey.questions.find((question) => question.id === questionId);
}

/**
 * Determine the next question in the default order.
 */
export function getDefaultNextQuestion(
  survey: SurveyDefinition,
  currentQuestionId: number,
): BranchingQuestion | null {
  const questions = getOrderedQuestions(survey);

  const currentIndex = questions.findIndex(
    (question) => question.id === currentQuestionId,
  );

  if (currentIndex === -1) {
    throw new Error('Current question does not exist');
  }

  return questions[currentIndex + 1] ?? null;
}

/**
 * Determine the next question based on a selected answer.
 *
 * Returns null when the survey is complete.
 */
export function getNextQuestion(
  survey: SurveyDefinition,
  currentQuestionId: number,
  selectedAnswerId: number,
): BranchingQuestion | null {
  // Find the current question.
  const currentQuestion = getQuestionById(survey, currentQuestionId);

  if (!currentQuestion) {
    throw new Error('Current question does not exist');
  }

  // Verify that the selected answer belongs to the question.
  const selectedAnswer = currentQuestion.choices.find(
    (answer) => answer.id === selectedAnswerId,
  );

  if (!selectedAnswer) {
    throw new Error('Selected answer does not belong to this question');
  }

  // Check for an explicit branching rule.
  if (selectedAnswer.branch) {
    const nextQuestionId = selectedAnswer.branch.nextQuestionId;

    // A null destination explicitly ends the survey.
    if (nextQuestionId === null) {
      return null;
    }

    const nextQuestion = getQuestionById(survey, nextQuestionId);

    if (!nextQuestion) {
      throw new Error('Invalid branching destination');
    }

    if (nextQuestion.id === currentQuestionId) {
      throw new Error('Question cannot branch to itself');
    }

    return nextQuestion;
  }

  // No branching rule: follow the default question order.
  return getDefaultNextQuestion(survey, currentQuestionId);
}

/**
 * Determine whether an answer completes the survey.
 */
export function isSurveyComplete(
  survey: SurveyDefinition,
  currentQuestionId: number,
  selectedAnswerId: number,
): boolean {
  return getNextQuestion(survey, currentQuestionId, selectedAnswerId) === null;
}
