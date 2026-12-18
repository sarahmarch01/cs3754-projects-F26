import {
  Link,
  useLoaderData,
  useRouteLoaderData,
  useSearchParams,
} from 'react-router';
import type { QuestionListResult } from '../util/questions';
import type { ProfileResult } from '../util/users';

// type UserResult = {
//   isOk: boolean;
//   value?: {
//     admin: boolean;
//   };
// };
export default function QuestionList() {
  const result = useLoaderData() as QuestionListResult;
  const [params] = useSearchParams();

  const userResult = useRouteLoaderData('root') as ProfileResult | undefined;
  const isAdmin = userResult?.isOk === true && userResult.value.admin;

  const page = Math.max(1, Number(params.get('page')) || 1);

  if (!result.isOk) {
    return <p>{result.error.message}</p>;
  }

  const { questions, count } = result.value;
  const totalPages = Math.ceil(count / 10);

  return (
    <div className="max-w-3xl mx-auto p-6">
      <h1 className="text-2xl font-bold mb-6">Questions</h1>

      {questions.length === 0 && <p>No questions found.</p>}

      {questions.map((question) => (
        <div key={question.id} className="card bg-base-100 shadow-md p-5 mb-4">
          {/* Question title */}
          <h2 className="text-xl font-semibold mb-2">{question.question}</h2>

          {/* Question description */}
          <p className="text-gray-500 mb-4">{question.description}</p>

          {/* Question actions */}
          <div className="flex gap-3">
            <Link
              to={`/questions/${question.id}/vote`}
              className="btn btn-primary btn-sm"
            >
              Vote
            </Link>

            <Link
              to={`/questions/${question.id}/results`}
              className="btn btn-outline btn-sm"
            >
              Results
            </Link>

            {isAdmin && (
              <Link
                to={`/questions/${question.id}/edit`}
                className="btn btn-secondary btn-sm"
              >
                Edit
              </Link>
            )}
          </div>
        </div>
      ))}

      {/* Pagination */}
      <p className="mb-3">
        Page {page} of {Math.max(totalPages, 1)}
      </p>

      <div className="flex gap-3">
        {page > 1 && (
          <Link
            to={`/questions?page=${page - 1}`}
            className="btn btn-outline btn-sm"
          >
            Previous
          </Link>
        )}

        {page < totalPages && (
          <Link
            to={`/questions?page=${page + 1}`}
            className="btn btn-outline btn-sm"
          >
            Next
          </Link>
        )}
      </div>
    </div>
  );
}
