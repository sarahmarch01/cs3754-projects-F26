import { useFetcher, useLoaderData } from 'react-router';
import type { UserListResult } from '../util/users';

// for deleting a user
function DeleteUserButton({ id }: { id: number }) {
  const fetcher = useFetcher();

  const result = fetcher.data as { error?: string } | undefined;

  return (
    <>
      <fetcher.Form
        method="post"
        action={`/users/${id}/delete`}
        onSubmit={(event) => {
          if (!window.confirm('Are you sure you want to delete this user?')) {
            event.preventDefault();
          }
        }}
      >
        <button
          type="submit"
          className="btn btn-error btn-sm"
          disabled={fetcher.state !== 'idle'}
        >
          {fetcher.state !== 'idle' ? 'Deleting...' : 'Delete'}
        </button>
      </fetcher.Form>

      {result?.error && (
        <p className="text-red-500" role="alert">
          {result.error}
        </p>
      )}
    </>
  );
}

export default function UserList() {
  const result = useLoaderData() as UserListResult;

  if (!result.isOk) {
    return <p>{result.error.message}</p>;
  }

  const users = result.value.users;

  return (
    <div className="max-w-4xl mx-auto p-6">
      <h1 className="text-2xl font-bold mb-4">Registered Users</h1>

      <div className="overflow-x-auto bg-base-100 rounded-lg shadow-md">
        <table className="table table-zebra w-full">
          <thead>
            <tr>
              <th>User ID</th>
              <th>Username</th>
              <th>Full Name</th>
              <th>Admin</th>
              <th>Actions</th>
            </tr>
          </thead>
          <tbody>
            {users.map((user) => (
              <tr key={user.id}>
                <td>{user.id}</td>
                <td>{user.username}</td>
                <td>{user.fullname}</td>
                <td>{user.admin ? 'Yes' : 'No'}</td>
                <td>
                  <DeleteUserButton id={user.id} />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {users.length === 0 && <p>No users found.</p>}
    </div>
  );
}
