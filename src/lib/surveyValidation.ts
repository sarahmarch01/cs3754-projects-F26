/*
 * Validation functions for adaptive surveys.
 */

import { getFirstQuestion, getNextQuestion } from './branching.js';

import type { SurveyDefinition } from './branching.js';

/**
 * Result returned after validating a survey.
 */
export interface ValidationResult {
  valid: boolean;
  errors: string[];
}

/**
 * Build a directed graph representing all possible
 * transitions between survey questions.
 */
export function buildSurveyGraph(
  survey: SurveyDefinition,
): Map<number, number[]> {
  const graph = new Map<number, number[]>();

  for (const question of survey.questions) {
    const destinations = new Set<number>();

    for (const answer of question.choices) {
      const nextQuestion = getNextQuestion(survey, question.id, answer.id);

      if (nextQuestion !== null) {
        destinations.add(nextQuestion.id);
      }
    }

    graph.set(question.id, [...destinations]);
  }

  return graph;
}

/**
 * Detect cycles using depth-first search.
 */
export function hasCycle(graph: Map<number, number[]>): boolean {
  const visited = new Set<number>();
  const recursionStack = new Set<number>();

  function dfs(questionId: number): boolean {
    // Encountered a question already on the current path.
    if (recursionStack.has(questionId)) {
      return true;
    }

    // This question has already been fully explored.
    if (visited.has(questionId)) {
      return false;
    }

    visited.add(questionId);
    recursionStack.add(questionId);

    const neighbors = graph.get(questionId) ?? [];

    for (const neighbor of neighbors) {
      if (dfs(neighbor)) {
        return true;
      }
    }

    recursionStack.delete(questionId);

    return false;
  }

  // Check every question, including disconnected ones.
  for (const questionId of graph.keys()) {
    if (dfs(questionId)) {
      return true;
    }
  }

  return false;
}

/**
 * Find all questions reachable from the starting question.
 */
export function findReachableQuestions(
  graph: Map<number, number[]>,
  startQuestionId: number,
): Set<number> {
  const visited = new Set<number>();

  function dfs(questionId: number): void {
    if (visited.has(questionId)) {
      return;
    }

    visited.add(questionId);

    const neighbors = graph.get(questionId) ?? [];

    for (const neighbor of neighbors) {
      dfs(neighbor);
    }
  }

  dfs(startQuestionId);

  return visited;
}

/**
 * Validate an entire adaptive survey before publishing.
 */
export function validateSurvey(survey: SurveyDefinition): ValidationResult {
  const errors: string[] = [];

  // A survey must contain at least one question.
  if (survey.questions.length === 0) {
    return {
      valid: false,
      errors: ['Survey must contain at least one question'],
    };
  }

  const questionIds = new Set(survey.questions.map((question) => question.id));

  // Validate all questions and answer choices.
  for (const question of survey.questions) {
    if (question.question.trim().length === 0) {
      errors.push(`Question ${question.id} cannot be empty`);
    }

    if (question.choices.length < 2) {
      errors.push(`Question ${question.id} must have at least two answers`);
    }

    for (const answer of question.choices) {
      if (answer.description.trim().length === 0) {
        errors.push(`Answer ${answer.id} cannot be empty`);
      }

      // Validate explicit branching destinations.
      if (answer.branch) {
        const destination = answer.branch.nextQuestionId;

        if (destination !== null) {
          if (!questionIds.has(destination)) {
            errors.push(
              `Answer ${answer.id} has an invalid branching destination`,
            );
          }

          if (destination === question.id) {
            errors.push(`Question ${question.id} cannot branch to itself`);
          }
        }
      }
    }
  }

  // Do not build the graph if basic validation failed.
  if (errors.length > 0) {
    return {
      valid: false,
      errors,
    };
  }

  const firstQuestion = getFirstQuestion(survey);

  if (!firstQuestion) {
    return {
      valid: false,
      errors: ['Survey has no starting question'],
    };
  }

  // Build the directed graph.
  const graph = buildSurveyGraph(survey);

  // Check for circular branching paths.
  if (hasCycle(graph)) {
    errors.push('Survey contains a circular branching path');
  }

  // Check for unreachable questions.
  const reachable = findReachableQuestions(graph, firstQuestion.id);

  for (const question of survey.questions) {
    if (!reachable.has(question.id)) {
      errors.push(`Question ${question.id} is unreachable`);
    }
  }

  return {
    valid: errors.length === 0,
    errors,
  };
}
