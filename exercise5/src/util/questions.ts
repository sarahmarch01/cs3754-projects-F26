import {
  isAuthenticated,
  makeAuthenticatedAPIRequest,
  requireAuthentication,
} from './auth';
import { redirect, type ActionFunctionArgs } from 'react-router';
// One answer choice returned by GET /api/question/:id
export type AnswerChoice = {
  id: number;
  description: string;
};
export type VoteResult = {
  choice: number;
  count: number;
};

export type ResultsResult =
  | {
      isOk: true;
      value: {
        question: Question;
        votes: VoteResult[];
      };
    }
  | {
      isOk: false;
      error: { message: string };
    };
// A question returned by the API

export type Question = {
  id: number;
  question: string;
  description: string;
  createdAt?: string;
  choices?: AnswerChoice[];
};

// Response from GET /api/question
export type QuestionListResult =
  | {
      isOk: true;
      value: {
        questions: Question[];
        count: number;
      };
    }
  | {
      isOk: false;
      error: { message: string };
    };

export type QuestionResult =
  | {
      isOk: true;
      value: Question;
    }
  | {
      isOk: false;
      error: { message: string };
    };

// Retrieve the list of questions
// Load all questions with pagination
export const loadQuestions = requireAuthentication(async ({ request }) => {
  const url = new URL(request.url);
  const page = Math.max(1, Number(url.searchParams.get('page')) || 1);

  return makeAuthenticatedAPIRequest({
    url: `/api/question?page=${page}&limit=10`,
  });
});

/**
 * load question get request
 * Load one question by ID
 */
export const loadQuestion = requireAuthentication(async ({ params }) => {
  return makeAuthenticatedAPIRequest({
    url: `/api/question/${params.id}`,
  });
});
/**
 * helper function for updating question
 */
export const loadQuestionForEdit = requireAuthentication(async ({ params }) => {
  return makeAuthenticatedAPIRequest({
    url: `/api/question/${params.id}`,
  });
}, true);
/**
 * react create question
 */
export async function createQuestion({ request }: ActionFunctionArgs) {
  // Check that the user is an admin
  if (!(await isAuthenticated({ mustbeadmin: true }))) {
    return redirect('/login');
  }

  // Get the submitted form data
  const formData = await request.formData();
  const question = formData.get('question');
  const description = formData.get('description');

  // Get all answer choices in their original order
  const choices = formData
    .getAll('choices')
    .filter(
      (choice): choice is string =>
        typeof choice === 'string' && choice.trim().length > 0,
    );

  // Send the question to Exercise 6
  const result = await makeAuthenticatedAPIRequest({
    url: '/api/question',
    method: 'POST',
    body: JSON.stringify({
      question: question,
      description: typeof description === 'string' ? description : '',
      choices,
    }),
  });

  if (!result.isOk) {
    return { error: result.error.message };
  }

  return redirect('/questions');
}

/**
 * update question
 */
export async function updateQuestion({ request, params }: ActionFunctionArgs) {
  const formData = await request.formData();

  const question = formData.get('question');
  const description = formData.get('description');
  const choices = formData.getAll('choices');

  // chec answer length
  if (
    !choices.some(
      (choice) => typeof choice === 'string' && choice.trim().length > 0,
    )
  ) {
    return { error: 'Add at least one answer choice.' };
  }

  const result = await makeAuthenticatedAPIRequest({
    url: `/api/question/${params.id}`,
    method: 'PUT',
    body: JSON.stringify({
      question,
      description,
      choices,
    }),
  });

  if (!result.isOk) {
    return { error: result.error.message };
  }

  return redirect('/questions');
}
/**
 * delete
 */
export async function deleteQuestion({ params }: ActionFunctionArgs) {
  const result = await makeAuthenticatedAPIRequest({
    url: `/api/question/${params.id}`,
    method: 'DELETE',
  });

  if (!result.isOk) {
    return { error: result.error.message };
  }

  return redirect('/questions');
}
/**
 * submit vote
 */
export async function submitVote({ request, params }: ActionFunctionArgs) {
  const formData = await request.formData();
  const choice = Number(formData.get('choice'));

  if (!Number.isSafeInteger(choice) || choice <= 0) {
    return { error: 'Please select an answer.' };
  }
  const result = await makeAuthenticatedAPIRequest({
    url: `/api/question/${params.id}/vote`,
    method: 'POST',
    body: JSON.stringify({ choice }),
  });

  if (!result.isOk) {
    return { error: result.error.message };
  }

  return redirect(`/questions/${params.id}/results`);
}
/**
 * load results
 */
export const loadResults = requireAuthentication(async ({ params }) => {
  const [question, results] = await Promise.all([
    makeAuthenticatedAPIRequest({
      url: `/api/question/${params.id}`,
    }),
    makeAuthenticatedAPIRequest({
      url: `/api/question/${params.id}/results`,
    }),
  ]);

  if (!question.isOk) return question;
  if (!results.isOk) return results;

  return {
    isOk: true as const,
    value: {
      question: question.value,
      votes: results.value,
    },
  };
});
