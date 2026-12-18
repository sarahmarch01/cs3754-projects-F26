import { useRef, useState } from 'react';
import {
  Form,
  Link,
  useActionData,
  useFetcher,
  useLoaderData,
  useNavigation,
} from 'react-router';
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
} from 'recharts';

import type {
  Question,
  QuestionResult,
  ResultsResult,
} from '../util/questions';
type ChoiceInput = {
  key: number;
  description: string;
};

/**
 * Shared form for creating and editing questions
 */
function QuestionForm({ question }: { question?: Question }) {
  const action = useActionData() as { error?: string } | undefined;
  const navigation = useNavigation();
  const fetcher = useFetcher();

  const nextKey = useRef(
    question?.choices?.length ? question.choices.length - 1 : 1,
  );

  const [choices, setChoices] = useState<ChoiceInput[]>(
    () =>
      question?.choices?.map((choice, index) => ({
        key: index,
        description: choice.description,
      })) ?? [
        { key: 0, description: '' },
        { key: 1, description: '' },
      ],
  );

  // Add an answer choice
  function addChoice() {
    nextKey.current += 1;
    setChoices([...choices, { key: nextKey.current, description: '' }]);
  }

  // Remove an answer choice
  function removeChoice(key: number) {
    setChoices(choices.filter((choice) => choice.key !== key));
  }

  // Change an answer choice
  function changeChoice(key: number, value: string) {
    setChoices(
      choices.map((choice) =>
        choice.key === key ? { ...choice, description: value } : choice,
      ),
    );
  }

  // Move an answer choice up or down
  function moveChoice(index: number, direction: number) {
    const updated = [...choices];
    const target = index + direction;

    if (target < 0 || target >= choices.length) return;

    [updated[index], updated[target]] = [updated[target], updated[index]];

    setChoices(updated);
  }

  const deleteResult = fetcher.data as { error?: string } | undefined;

  return (
    <div className="min-h-[80vh] flex items-center justify-center">
      <div className="w-full max-w-lg p-6">
        <h1 className="text-2xl font-bold mb-4">
          {question ? 'Edit Question' : 'Create Question'}
        </h1>

        {question && (
          <p>Warning: Editing this question will reset its votes.</p>
        )}

        {action?.error && (
          <p className="text-red-500 mb-4" role="alert">
            {action.error}
          </p>
        )}

        <Form method="post" className="flex flex-col gap-4">
          <div>
            <label htmlFor="question">Question:</label>
            <input
              id="question"
              name="question"
              defaultValue={question?.question ?? ''}
              className="input w-full"
              required
            />
          </div>

          <div>
            <label htmlFor="description">Description:</label>
            <textarea
              id="description"
              name="description"
              defaultValue={question?.description ?? ''}
              className="textarea w-full"
            />
          </div>

          <h2 className="text-xl font-semibold">Answer Choices</h2>

          {choices.map((choice, index) => (
            <div key={choice.key} className="flex items-center gap-2">
              <input
                name="choices"
                value={choice.description}
                className="input flex-1 min-w-0"
                aria-label={`Answer choice ${index + 1}`}
                onChange={(event) =>
                  changeChoice(choice.key, event.target.value)
                }
              />

              <button
                type="button"
                className="btn btn-outline btn-sm"
                onClick={() => removeChoice(choice.key)}
              >
                Remove
              </button>

              <button
                type="button"
                className="btn btn-outline btn-sm"
                disabled={index === 0}
                onClick={() => moveChoice(index, -1)}
              >
                Up
              </button>

              <button
                type="button"
                className="btn btn-outline btn-sm"
                disabled={index === choices.length - 1}
                onClick={() => moveChoice(index, 1)}
              >
                Down
              </button>
            </div>
          ))}

          <button type="button" className="btn btn-outline" onClick={addChoice}>
            + Add Choice
          </button>

          <div>
            <button
              type="submit"
              className="btn btn-primary w-full"
              disabled={
                navigation.state === 'submitting' ||
                !choices.some((choice) => choice.description.trim())
              }
            >
              {navigation.state === 'submitting'
                ? 'Saving...'
                : question
                  ? 'Save Changes'
                  : 'Create Question'}
            </button>
          </div>
        </Form>

        {/* Only existing questions can be deleted */}
        {question && (
          <>
            <fetcher.Form
              method="post"
              action={`/questions/${question.id}/delete`}
              className="mt-4"
              onSubmit={(event) => {
                if (!window.confirm('Delete this question?')) {
                  event.preventDefault();
                }
              }}
            >
              <button
                type="submit"
                className="btn btn-error w-full"
                disabled={fetcher.state !== 'idle'}
              >
                Delete Question
              </button>
            </fetcher.Form>

            {deleteResult?.error && (
              <p className="text-red-500 mt-2" role="alert">
                {deleteResult.error}
              </p>
            )}
          </>
        )}

        <p className="text-center mt-4">
          <Link to="/questions" className="link link-primary">
            Back to Questions
          </Link>
        </p>
      </div>
    </div>
  );
}

/**
 * Create question page
 */
export function CreateQuestion() {
  return <QuestionForm />;
}

/**
 * Edit question page
 */
export function EditQuestion() {
  const result = useLoaderData() as QuestionResult;

  if (!result.isOk) {
    return <p role="alert">{result.error.message}</p>;
  }

  return <QuestionForm key={result.value.id} question={result.value} />;
}

/**
 * Vote on a question
 */
export function VoteQuestion() {
  const result = useLoaderData() as QuestionResult;
  const action = useActionData() as { error?: string } | undefined;
  const navigation = useNavigation();

  if (!result.isOk) {
    return <p role="alert">{result.error.message}</p>;
  }

  const question = result.value;

  return (
    <div className="min-h-[80vh] flex items-center justify-center">
      <div className="w-full max-w-md p-6">
        <h1 className="text-2xl font-bold mb-2">{question.question}</h1>

        <p className="text-gray-500 mb-4">{question.description}</p>

        {action?.error && (
          <p className="text-red-500 mb-4" role="alert">
            {action.error}
          </p>
        )}

        <Form method="post" className="flex flex-col gap-4">
          {question.choices?.map((choice) => (
            <label key={choice.id} className="flex items-center gap-2">
              <input
                type="radio"
                name="choice"
                value={choice.id}
                className="radio radio-primary"
                required
              />
              {choice.description}
            </label>
          ))}

          <button
            type="submit"
            className="btn btn-primary w-full"
            disabled={navigation.state === 'submitting'}
          >
            {navigation.state === 'submitting'
              ? 'Submitting...'
              : 'Submit Vote'}
          </button>
        </Form>

        <p className="text-center mt-4">
          <Link
            to={`/questions/${question.id}/results`}
            className="link link-primary"
          >
            View Results
          </Link>
        </p>
      </div>
    </div>
  );
}

/**
 * Display question voting results
 */
export function QuestionResults() {
  const result = useLoaderData() as ResultsResult;

  if (!result.isOk) {
    return <p role="alert">{result.error.message}</p>;
  }

  const { question, votes } = result.value;

  // Match vote totals to answer choice descriptions
  const chartData = (question.choices ?? []).map((choice) => {
    const vote = votes.find((v) => v.choice === choice.id);

    return {
      name: choice.description,
      count: vote?.count ?? 0,
    };
  });

  return (
    <div className="min-h-[80vh] flex items-center justify-center">
      <div className="w-full max-w-2xl p-6">
        <h1 className="text-2xl font-bold mb-2">
          Results: {question.question}
        </h1>
        <p className="text-gray-500 mb-6">{question.description}</p>
        {chartData.length === 0 ? (
          <p>No answer choices available.</p>
        ) : (
          <>
            <div className="w-full h-72">
              <ResponsiveContainer width="100%" height={300}>
                <BarChart data={chartData}>
                  <XAxis dataKey="name" />
                  <YAxis allowDecimals={false} />
                  <Tooltip />
                  <Bar dataKey="count" fill="#8884d8" />
                </BarChart>
              </ResponsiveContainer>
            </div>
            <div className="mt-4">
              {chartData.map((choice) => (
                <p key={choice.name}>
                  {choice.name}: {choice.count} votes
                </p>
              ))}
            </div>
          </>
        )}
        <p className="text-center mt-6">
          <Link to="/questions" className="link link-primary">
            Back to Questions
          </Link>
        </p>
      </div>
    </div>
  );
}

// export function QuestionList() {
//   // Display all questions
// }

// export function CreateQuestion() {
//   // Form to create a question
// }

// export function EditQuestion() {
//   // Form to edit an existing question
// }

// export function VoteQuestion() {
//   // Allow users to vote
// }

// export function QuestionResults() {
//   // Display results
// }
