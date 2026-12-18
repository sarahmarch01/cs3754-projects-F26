import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { createBrowserRouter } from 'react-router';
import { RouterProvider } from 'react-router/dom';

import Welcome from './pages/Welcome';
import Login from './pages/Login';
import type { NavItem } from './components/Navbar';
import { loadUser, postLogin, requireAuthentication } from './util/auth';

import {
  postRegister,
  loadProfile,
  updateProfile,
  loadUsers,
  deleteUsers,
} from './util/users';
import './index.css';
import App from './App.tsx';
import Profile from './pages/Profile';
import Register from './pages/Register';
import UserList from './pages/UserList';
import QuestionList from './pages/QuestionList.tsx';
import {
  loadQuestions,
  createQuestion,
  updateQuestion,
  loadQuestion,
  loadQuestionForEdit,
  deleteQuestion,
  loadResults,
  submitVote,
} from './util/questions.ts';
import {
  CreateQuestion,
  EditQuestion,
  QuestionResults,
  VoteQuestion,
} from './pages/EditQuestion.tsx';

const navItems: NavItem[] = [
  { id: 'home', label: 'Home', to: '/', end: true },
  { id: 'login', label: 'Login', to: '/login', end: true },
  { id: 'register', label: 'Register', to: '/register', end: true },
  {
    id: 'profile',
    label: 'Profile',
    to: '/profile',
    end: true,
    loggedinonly: true,
  },
  { id: 'users', label: 'Users', to: '/users', end: true, adminonly: true },
  {
    id: 'questions',
    label: 'Questions',
    to: '/questions',
    end: true,
    loggedinonly: true,
  },
  {
    id: 'create-question',
    label: 'Create Question',
    to: '/questions/new',
    end: true,
    adminonly: true,
  },
];

// eslint-disable-next-line react-refresh/only-export-components
const Loading = () => <div>Loading...</div>;

/*
 * Router configuration.
 */
const router = createBrowserRouter([
  {
    path: '/',
    Component: () => {
      return <App navItems={navItems} />;
    },
    loader: loadUser,
    id: 'root',
    HydrateFallback: Loading,
    children: [
      {
        index: true,
        Component: Welcome,
      },
      {
        path: '/login',
        Component: Login,
        action: postLogin,
      },
      {
        path: '/register',
        Component: Register,
        action: postRegister,
      },
      {
        path: '/profile',
        Component: Profile,
        loader: loadProfile,
        action: updateProfile,
      },
      {
        path: '/users',
        Component: UserList,
        loader: loadUsers,
      },
      // Display all questions
      {
        path: '/questions',
        Component: QuestionList,
        loader: loadQuestions,
      },
      // Create a question (admin only)
      {
        path: '/questions/new',
        Component: CreateQuestion,
        loader: requireAuthentication(async () => null, true),
        action: createQuestion,
      },
      // Edit a question (admin only)
      {
        path: '/questions/:id/edit',
        Component: EditQuestion,
        loader: loadQuestionForEdit,
        action: updateQuestion,
      },
      // Delete a question
      {
        path: '/questions/:id/delete',
        action: deleteQuestion,
      },
      // Vote on a question
      {
        path: '/questions/:id/vote',
        Component: VoteQuestion,
        loader: loadQuestion,
        action: submitVote,
      },
      // View voting results
      {
        path: '/questions/:id/results',
        Component: QuestionResults,
        loader: loadResults,
      },
      {
        path: '/users/:id/delete',
        action: deleteUsers,
      },
    ],
  },
]);

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <RouterProvider router={router} />
  </StrictMode>,
);
