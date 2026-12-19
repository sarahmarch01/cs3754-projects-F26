import { describe, it, expect } from 'vitest';

import {
  getFirstQuestion,
  getNextQuestion,
} from '../../../src/lib/branching.js';

import type { SurveyDefinition } from '../../../src/lib/branching.js';

import { validateSurvey } from '../../../src/lib/surveyValidation.js';

const survey: SurveyDefinition = {
  id: 1,
  questions: [
    {
      id: 1,
      position: 0,
      question: 'Are you a CS major?',
      choices: [
        {
          id: 1,
          description: 'Yes',
          branch: {
            nextQuestionId: 2,
          },
        },
        {
          id: 2,
          description: 'No',
          branch: {
            nextQuestionId: 3,
          },
        },
      ],
    },
    {
      id: 2,
      position: 1,
      question: 'Favorite programming language?',
      choices: [
        {
          id: 3,
          description: 'Python',
          branch: {
            nextQuestionId: 4,
          },
        },
        {
          id: 4,
          description: 'Java',
          branch: {
            nextQuestionId: 4,
          },
        },
      ],
    },
    {
      id: 3,
      position: 2,
      question: 'What is your major?',
      choices: [
        {
          id: 5,
          description: 'Engineering',
          branch: {
            nextQuestionId: 4,
          },
        },
        {
          id: 6,
          description: 'Other',
          branch: {
            nextQuestionId: 4,
          },
        },
      ],
    },
    {
      id: 4,
      position: 3,
      question: 'What year are you?',
      choices: [
        {
          id: 7,
          description: 'Senior',
        },
        {
          id: 8,
          description: 'Junior',
        },
      ],
    },
  ],
};

describe('Adaptive survey branching', () => {
  it('finds the first question', () => {
    expect(getFirstQuestion(survey)?.id).toBe(1);
  });

  it('follows the Yes branch', () => {
    expect(getNextQuestion(survey, 1, 1)?.id).toBe(2);
  });

  it('follows the No branch', () => {
    expect(getNextQuestion(survey, 1, 2)?.id).toBe(3);
  });

  it('skips an unrelated question', () => {
    expect(getNextQuestion(survey, 2, 3)?.id).toBe(4);
  });

  it('completes the survey after the last question', () => {
    expect(getNextQuestion(survey, 4, 7)).toBeNull();
  });

  it('rejects an answer from another question', () => {
    expect(() => getNextQuestion(survey, 1, 7)).toThrow();
  });

  it('follows the default question order', () => {
    const copy = structuredClone(survey);

    copy.questions[0].choices[0].branch = null;

    expect(getNextQuestion(copy, 1, 1)?.id).toBe(2);
  });

  it('supports explicitly ending a survey', () => {
    const copy = structuredClone(survey);

    copy.questions[0].choices[0].branch = {
      nextQuestionId: null,
    };

    expect(getNextQuestion(copy, 1, 1)).toBeNull();
  });
});

describe('Adaptive survey validation', () => {
  it('accepts a valid survey', () => {
    expect(validateSurvey(survey).valid).toBe(true);
  });

  it('rejects an empty survey', () => {
    expect(
      validateSurvey({
        id: 2,
        questions: [],
      }).valid,
    ).toBe(false);
  });

  it('detects circular branching', () => {
    const copy = structuredClone(survey);

    copy.questions[3].choices[0].branch = {
      nextQuestionId: 1,
    };

    const result = validateSurvey(copy);

    expect(result.valid).toBe(false);

    expect(result.errors).toContain(
      'Survey contains a circular branching path',
    );
  });

  it('detects unreachable questions', () => {
    const copy = structuredClone(survey);

    copy.questions[0].choices[1].branch = {
      nextQuestionId: 2,
    };

    const result = validateSurvey(copy);

    expect(result.valid).toBe(false);

    expect(result.errors).toContain('Question 3 is unreachable');
  });

  it('rejects invalid branching destinations', () => {
    const copy = structuredClone(survey);

    copy.questions[0].choices[0].branch = {
      nextQuestionId: 999,
    };

    expect(validateSurvey(copy).valid).toBe(false);
  });

  it('rejects self-referencing questions', () => {
    const copy = structuredClone(survey);

    copy.questions[0].choices[0].branch = {
      nextQuestionId: 1,
    };

    expect(validateSurvey(copy).valid).toBe(false);
  });

  it('rejects questions with no answers', () => {
    const copy = structuredClone(survey);

    copy.questions[0].choices = [];

    expect(validateSurvey(copy).valid).toBe(false);
  });
});
