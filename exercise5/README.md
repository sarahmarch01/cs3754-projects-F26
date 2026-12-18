# React Frontend 2026, Stage 1

In this assignment, you are being asked to write a rudimentary
frontend for user authentication and management using the API you created
in the last exercise.

We will be using the [React](https://reactjs.org) framework.
The learning goal is to get started with React by examining, building, and
combining React components. You will also become familiar with associated
toolchains and framework libraries, including vite and react-router.

## Preparation:

You will need to work with your API stage 2 implementation (exercise 4).
We assume that you started your API server (by default, it uses port 3000).
The provided code calls the API under `/api/user`, as in exercise 4.
You can change this assumption in [`vite.config.ts`](vite.config.ts), which
configures a proxy server under which the API will be accessible.

Make two changes to your exercise 4 API in `src/routes/user/index.ts` first:

1. `GET /api/user` should also return `admin` and `fullname` for each user,
   so that the user list can show them. The listing test accepts the extra
   fields.
2. Add a logout endpoint that clears the refresh cookie and returns 204. The
   cookie is sent only to `/api/user/refresh`, so clear it with the same
   `path` you set it with:

   ```ts
   fastify.post('/logout', async (_req, res) => {
     res.clearCookie(config.auth.refresh_cookie_name, {
       path: `${fastify.prefix}/refresh`,
     });
     return res.code(204).send();
   });
   ```

To check both changes, log in as an admin, list the users with the
`accessToken` from the reply, and log out:

```bash
curl -s -X POST localhost:3000/api/user/login -H 'Content-Type: application/json' -d '{"username":"<admin>","password":"<password>"}'
curl -s localhost:3000/api/user -H 'Authorization: Bearer <accessToken>'
curl -si -X POST localhost:3000/api/user/logout
```

Each user in the list should include `admin` and `fullname`. Logout should
answer `204 No Content` with a `set-cookie` line containing `Max-Age=0` and
`Path=/api/user/refresh`.

## Requirements

The partial application provided in this repository provides a rudimentary
navigation bar and one form to log in a user. You should add the following:

- a child route to register as a user. Newly registered users should be logged in.

- a child route to display the user's "profile", that is, the current user's username and fullname.
  This route should also allow the user to update their profile, including changing their
  password. This route should be available only to logged-in users.

- a child route to list all users in a table.
  This option should be available only if the user that is currently logged in
  is an admin.

For testing, you may find it useful to add a logout route. Supporting logout
requires clearing the refresh token cookie and access token, which requires an
additional API end point (`POST /api/user/logout`, see Preparation).

## Setup:

Clone the repository onto your machine.

    git clone git@git.cs.vt.edu:cs3754-f26/exercise5.git
    cd exercise5

Work in that clone and commit as you go, since your submission is built from
your git history. Do not push your work to a public repository, because that
publishes your solution.
If you're in doubt about any of these steps, ask!

## Provided Code:

The provided code was created from scratch using the vite template
generator (`npm create vite`), selecting TypeScript and React, and then adding React Router.

The provided code uses [data mode](https://reactrouter.com/start/modes#data) of React Router v7.
We ask that your application uses this library and this mode. This will allow us to cleanly
separate front end and back end later on. You should use RRv7 in data mode for this project.

The provided code includes [tailwindcss](https://tailwindcss.com/) and [daisyUI](https://daisyui.com/)
but does not use a UI component library.

You are welcome to use some of the provided utility functions in `util/auth.ts`, particularly
the return result conventions in `util/result.ts`, but you are not required to.

## How the project works:

`src/main.tsx` declares the router. The root route renders `src/App.tsx`, which
shows the navigation bar and renders the child routes under `<Outlet />`. Its
loader, `loadUser`, fetches the logged-in user from `GET /api/user/:id`. The
`/login` route renders the form in `src/components/forms/login.tsx`, and its
action, `postLogin`, posts the form to `/api/user/login` and stores the access
token in `localStorage`. The refresh token is a cookie, so the browser keeps it.

`makeAuthenticatedAPIRequest` in `src/util/auth.ts` adds the access token to a
request. If the API answers 401, it calls `/api/user/refresh` once and retries.
`requireAuthentication` wraps a loader so that a user who is not logged in is
sent to `/login`. The `adminonly` and `loggedinonly` flags in `navItems` hide
links in the navigation bar.

## What to do:

1. Run `npm install`.
2. Make the Preparation changes to your exercise 4 API, then start it with
   `npm run dev` in its own folder.
3. Run `npm run dev` here and open http://localhost:5173. Log in with a user
   you created in exercise 4, and the navigation bar shows their full name.
4. Add the register, profile, and user list routes from Requirements, and add
   their links to `navItems`.
5. Run `npm run build`, `npm run lint` and `npm run formatcheck` and fix what
   they report.
6. Commit your changes, then follow Submission below.

## Hints:

`makeAuthenticatedAPIRequest` renews the access token only when the 401 has
the detail `missing or invalid bearer token`. If your exercise 4 API reports a
different detail when the access token is missing or expired, you will appear
logged out after 2 minutes. Use that detail in your API, or change the check.

## TypeScript, Linting, Formatting

The provided code should cleanly compile, lint, and be formatted correctly.

To verify this, you can use

```
npm run build
npm run lint
npm run formatcheck
```

## Submission

Make sure the code you submit builds, passes lint, and is correctly formatted.

1. Follow the submission instructions posted on Canvas.
2. If you make changes to your backend, please `git archive` it and include
   the .tar file in your submission as well. The TAs will use this one
   instead of the old one you submitted previously.

When done, prepare a narrated video demoing your application; no more than
10 minutes. Use of AI is prohibited in making any part of the video and
presentation submissions.
In your narrated demo,

- show each aspect of the required functionality
- discuss how you implemented error handling
- describe whether or not you made use of generative AI in creating your solution
