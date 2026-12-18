import { redirect, type ActionFunctionArgs } from 'react-router';
import {
  isAuthenticated,
  loadUser,
  makeAuthenticatedAPIRequest,
  requireAuthentication,
  submitLoginForm,
} from './auth';
// The partial application provided in this repository provides a rudimentary
// navigation bar and one form to log in a user. You should add the following:

// - a child route to register as a user. Newly registered users should be logged in.

// - a child route to display the user's "profile", that is, the current user's username and fullname.
//   This route should also allow the user to update their profile, including changing their
//   password. This route should be available only to logged-in users.

// - a child route to list all users in a table.
//   This option should be available only if the user that is currently logged in
//   is an admin.

export type User = {
  id: number;
  username: string;
  fullname: string;
  admin: boolean;
  email?: string;
};

export type ProfileResult =
  | { isOk: true; value: User }
  | { isOk: false; error: { message: string } };

export type UserListResult =
  | { isOk: true; value: { users: User[] } }
  | { isOk: false; error: { message: string } };

export type ActionResult = {
  success?: string;
  error?: string;
};

// postRegister() --> Register a new user and automatically log them in
export async function postRegister({ request }: { request: Request }) {
  return submitLoginForm('/api/user', request);
}

// loadProfile() --> Get the currently logged-in user's information
export const loadProfile = requireAuthentication(async () => {
  return loadUser();
});
// updateProfile() --> Update the user's fullname or password PUT
export async function updateProfile({
  request,
}: ActionFunctionArgs): Promise<ActionResult | Response> {
  // Check that user is logged in
  if (!(await isAuthenticated({}))) {
    return redirect('/login');
  }

  // Get current user information
  const currentUser = (await loadUser()) as ProfileResult;

  if (!currentUser.isOk) {
    return {
      error: currentUser.error.message,
    };
  }

  const userId = currentUser.value.id;

  // Read form data
  const formData = await request.formData();
  const fullname = formData.get('fullname');
  const password = formData.get('password');

  // Validate full name
  if (typeof fullname !== 'string' || fullname.trim().length === 0) {
    return { error: 'Full name cannot be empty.' };
  }

  // Prepare update
  const updates: {
    fullname: string;
    password?: string;
  } = {
    fullname: fullname.trim(),
  };

  // Only include password if it was changed
  if (typeof password === 'string' && password.length > 0) {
    if (password.length < 8) {
      return { error: 'Password must be at least 8 characters.' };
    }
    updates.password = password;
  }

  // Update user through Exercise 6 API
  const result = await makeAuthenticatedAPIRequest({
    url: `/api/user/${userId}`,
    method: 'PUT',
    body: JSON.stringify(updates),
  });

  if (!result.isOk) {
    return { error: result.error.message };
  }

  return { success: 'Profile updated successfully!' };
}

// loadUsers() --> Retrieve registered users (admin only) GET

export const loadUsers = requireAuthentication(async () => {
  return makeAuthenticatedAPIRequest({
    url: '/api/user',
  });
}, true);

// deleteUsers() --> get user and delete (admin Only)
export async function deleteUsers({ params }: ActionFunctionArgs) {
  const result = await makeAuthenticatedAPIRequest({
    url: `/api/user/${params.id}`,
    method: 'DELETE',
  });

  if (!result.isOk) {
    return { error: result.error.message };
  }

  return redirect('/users');
}
