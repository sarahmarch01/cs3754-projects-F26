import {
  Form,
  useLoaderData,
  useActionData,
  useNavigation,
} from 'react-router';

import type { ProfileResult, ActionResult } from '../util/users';

export default function Profile() {
  const result = useLoaderData() as ProfileResult;
  const action = useActionData() as ActionResult | undefined;
  const navigation = useNavigation();

  if (!result.isOk) {
    return <p>{result.error.message}</p>;
  }

  const user = result.value;

  return (
    <div className="min-h-[80vh] flex items-center justify-center">
      <div className="w-full max-w-md p-4">
        <h1 className="text-2xl font-bold mb-4">My Profile</h1>

        <p>Username: {user.username}</p>
        <p>Full Name: {user.fullname}</p>

        {action?.error && (
          <p className="text-red-500 mt-4" role="alert">
            {action.error}
          </p>
        )}

        {action?.success && (
          <p className="text-green-600 mt-4" role="status">
            {action.success}
          </p>
        )}

        <Form method="post" className="flex flex-col gap-4 mt-4">
          <div>
            <label htmlFor="fullname">Full Name:</label>
            <input
              id="fullname"
              name="fullname"
              type="text"
              defaultValue={user.fullname}
              className="input w-full"
              required
            />
          </div>

          <div>
            <label htmlFor="password">New Password:</label>
            <input
              id="password"
              name="password"
              type="password"
              placeholder="Leave blank to keep current password"
              className="input w-full"
            />
          </div>

          <button
            type="submit"
            className="btn btn-primary"
            disabled={navigation.state === 'submitting'}
          >
            {navigation.state === 'submitting' ? 'Saving...' : 'Save Changes'}
          </button>
        </Form>
      </div>
    </div>
  );
}
