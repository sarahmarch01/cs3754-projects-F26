# User and Question API, Stage 3

## Requirements:

This stage will build on stage 2, but will expand it in 2 ways:

1. By using a relational database (PostgreSQL) + ORM (drizzle-kit)

2. By adding API entry points to implement survey question and vote
   management functions to add survey questions and answer choices.

First, make sure that your stage 2 works and passes all the tests. Although you should start
over with a new git repository, you should carry over and reuse your stage 2 implementation
of REST API calls as appropriate for this stage. Compared to stage 2, this repository
has some refactorings that move the location of some functions, but otherwise is similar
to the stage 2 one.

Endpoints to be implemented:

**Admin only**

    GET     /api/user              Lists all users
    POST    /api/question          Create a new question
    PUT     /api/question/:id      Update an existing question
    DELETE  /api/question/:id      Delete a question with its answer choices and votes

**Admin or regular user with matching `id`**

    GET     /api/user/:id          Retrieve a user's information
    PUT     /api/user/:id          Update a user's information
    DELETE  /api/user/:id          Delete a user identified by its id
    POST    /api/user/refresh      Refresh a JWT access token

**Regular user**

    GET     /api/question              List questions
    GET     /api/question/:id          Get an existing question
    POST    /api/question/:id/vote     Vote on a question
    GET     /api/question/:id/vote     Get the user's own vote on a question
    GET     /api/question/:id/results  Get vote tallies on a question

**No authentication**

    POST    /api/user              Create a new user, log them in, and return
                                   access and refresh tokens
    POST    /api/user/login        Authenticate a regular user or admin using a password
                                   and return access and refresh tokens
    POST    /api/user/logout       Logout (already implemented)

For the details of the expected inputs and responses see the code.

For the assignment, we are again providing a skeleton of our implementation.

## Database

We will be using [PostgreSQL](https://www.postgresql.org/) as our database.
You may install it in a container, see [here](pg-installation-notes.md) for how.
Make sure to update [config/default.yaml](config/default.yaml) with the access parameters
for your database.

The server uses the database `appdb` (set in `config/development.yaml`), and the
tests use a second database `testdb` (set in `config/test.yaml`). The container
creates only `appdb`, so create `testdb` yourself and then create the tables in
both databases:

    docker exec -it appdb-db createdb -U appuser testdb
    npx drizzle-kit push
    NODE_ENV=test npx drizzle-kit push

The database is implemented as a separate layer, which means that your API
implementation should not directly access any database (or ORM) functions.
This will allow, in the future, to switch to another ORM and/or database.
See [src/db/questions.ts](src/db/questions.ts) and [src/db/users.ts](src/db/users.ts)
for how you could structure this layer. (If you decide on different functions, that's
fine, too, as long as the database layer remains in place.)

## ORM

We will be using [drizzle](https://orm.drizzle.team/) as our ORM.
I have created the [src/db/schema.ts](src/db/schema.ts) and relation file for you,
which you are welcome to use and build from.

## Setup:

Clone the repository onto your machine.

    git clone git@git.cs.vt.edu:cs3754-f26/exercise6.git
    cd exercise6

Work in that clone and commit as you go, since your submission is built from
your git history. Do not push your work to a public repository, because that
publishes your solution.
If you're in doubt about any of these steps, ask!

## How the project works:

The layout is the same as in stage 2. `src/app.ts` loads the plugins in
`src/plugins`, then the routes in `src/routes` under the `/api` prefix, so
`src/routes/user/index.ts` serves `/api/user` and `src/routes/question/index.ts`
serves `/api/question`. Token signing and the `mustbeauthenticated` and
`mustbeadmin` decorators are now written for you in `src/routes/auth-utils.ts`.

Every place marked `/* Implement this */` is yours. The route handlers call the
functions in `src/db/users.ts` and `src/db/questions.ts`, and only those files
use drizzle. The import of these functions is commented out at the top of each
route file. The database functions return `Ok(value)` or `Err(error)` from
`src/lib/result.ts`, so a handler can turn an `Err` into the right HTTP error.
`src/db/schema.ts` defines the tables, and `src/db/relations.ts` tells drizzle
that a question has many answer choices.

## What to do:

1. Run `npm install`, then set up the database as described under Database.
2. Read the route files, the database layer, and the tests in `test/routes/`.
3. Run `npm run test`. Only 2 of the 104 tests pass before you write
   anything, and most are skipped, because each test file logs in first.
   Start with `src/db/users.ts` and the `/api/user` routes. With those done,
   59 tests pass.
4. Implement `src/db/questions.ts` and the `/api/question` routes until all
   104 tests pass. To try the API by hand, run `npm run dev` in one window and
   the scripts in `scripts/` in another.
5. Run `npm run lint`, `npm run formatcheck` and `npm run build:ts` and fix
   what they report.
6. Commit your changes, then follow Submission below.

## Hints:

Each of the four files you complete starts with an `eslint-disable` line, so
that `npm run lint` passes on the starter code. Remove that line once the file
is implemented.

When an insert or update violates a constraint, drizzle throws a
`DrizzleQueryError` whose `cause` holds the Postgres error code and the
constraint name. For example, a duplicate username has `code` `23505` and
`constraint` `users_username_key`, and a duplicate email has
`users_email_key`. Report both as 409.

Some tests check exact text. A refresh request without a cookie must report
`missing refresh cookie`, and reuse of a revoked refresh token must report
`refresh token reuse detected`. A failed login must report the same detail
whether the username or the password was wrong. The success messages for
voting, updating, and deleting a question must contain `vote`, `updated`, and
`deleted`.

`scripts/sign_user_up.sh username password fullname email` creates a user
through the API. New users are never admins. To make one, run
`npx tsx scripts/make_user_admin.ts username`. The user must then log in
again, because the role is stored in the tokens, and a refresh keeps the old
role.

## Linting and formatting:

Setup, linting, and formatting are as in the previous project using
ESLint and Prettier as per `eslint.config.js` and `.prettierrc`. You
may add additional rules, but you may not remove any.

When you're done, running `npm run formatcheck` and `npm run lint`
should not output any errors. The code should also compile via `npm run build:ts`

## Submission

You will be submitting the entire project directory, but you may
not make changes to the tests file we provide. To submit, please commit your
changes to your clone.

_After_ you have committed your code, use `git archive` to prepare a tar file for submission:

```bash
git archive --format=tar --output=api-stage-3.tar --prefix=<yourpid>-api-stage-3/ yourbranch
```

For instance, if your pid were `jdoe` and you had committed your changes to a
`main` branch, it would be:

```bash
git archive --format=tar --output=api-stage-3.tar --prefix=jdoe-api-stage-3/ main
```

Note that `git archive` will only archive committed code, not code that's uncommitted
and dirty in your working directory. You should make it a habit to frequently
commit your code as you work and develop.

Then you upload api-stage-3.tar as part of your submission.

When done, record a narrated video of no more than 10 minutes. Open with a
short presentation of no more than 4 slides, covering the points below in the
first few minutes. Spend the rest of the video demoing your API, for example
by signing up and logging in users, creating and updating a question, and
voting and viewing the results with curl or the scripts in `scripts/`.
These limits will be strictly enforced. Use of AI is prohibited in making
any part of the video and presentation submissions.
In your slides, discuss

- what this exercise was about (a synopsis)
- given 2 examples, explain how the ORM translated the database accesses
  into SQL. Provide the actual SQL used.
- explain how you leveraged the ORM's relation builder to simplify your
  implementation
- explain how you communicate database conflicts from the database layer
  to the API layer
- describe whether or not you made use of generative AI in creating your solution
