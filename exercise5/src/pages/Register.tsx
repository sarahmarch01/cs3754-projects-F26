import { Form, useActionData, useNavigation } from 'react-router';

export default function Register() {
  const result = useActionData() as
    | { isOk: boolean; error?: { message: string } }
    | undefined;

  const navigation = useNavigation();

  return (
    <div className="min-h-[80vh] flex items-center justify-center">
      <div className="w-full max-w-md p-4">
        <h1 className="text-2xl font-bold mb-4">Register</h1>

        {result && !result.isOk && (
          <p className="text-red-500 mb-4" role="alert">
            {result.error?.message}
          </p>
        )}

        {/* ADDED: Vertical form layout */}
        <Form method="post" className="flex flex-col gap-4">
          <div>
            <label htmlFor="username">Username:</label>
            <input
              id="username"
              name="username"
              type="text"
              className="input w-full"
              required
            />
          </div>

          <div>
            <label htmlFor="fullname">Full Name:</label>
            <input
              id="fullname"
              name="fullname"
              type="text"
              className="input w-full"
              required
            />
          </div>

          <div>
            <label htmlFor="email">Email:</label>
            <input
              id="email"
              name="email"
              type="email"
              className="input w-full"
              required
            />
          </div>

          <div>
            <label htmlFor="password">Password:</label>
            <input
              id="password"
              name="password"
              type="password"
              className="input w-full"
              minLength={8}
              required
            />
          </div>

          <button
            type="submit"
            className="btn btn-primary"
            disabled={navigation.state === 'submitting'}
          >
            {navigation.state === 'submitting' ? 'Registering...' : 'Register'}
          </button>
        </Form>
      </div>
    </div>
  );
}
