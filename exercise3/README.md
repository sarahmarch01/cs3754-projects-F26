# User API, Stage 1

## Requirements:

In this assignment, you will be writing code for the first stage of the user management
component of your application. You will be building a simple [REST](https://restfulapi.net/)
API that has the ability to add users, assign ids to them, store their username, full name,
and password, and retrieve information about users and delete users.

You must support the following end points:

    GET     /api/user       Lists all users
    POST    /api/user       Create a new user and return its id
    DELETE  /api/user       Delete the entire user database
    GET     /api/user/:id   Retrieve a user's information
    PUT     /api/user/:id   Update a user's information
    DELETE  /api/user/:id   Delete a user identified by its id

## Setup:

Clone the repository onto your machine.

    git clone git@git.cs.vt.edu:cs3754-f26/exercise3.git
    cd exercise3

Work in that clone and commit as you go, since your submission is built from
your git history. Do not push your work to a public repository, because that
publishes your solution.
If you're in doubt about any of these steps, ask!

## How the project works:

`src/app.ts` loads every plugin in `src/plugins`, then loads every route in
`src/routes` under the `/api` prefix. That is why `src/routes/user/index.ts`
serves `/api/user`. That file already declares the six routes and their JSON
schemas, and Fastify checks a request against those schemas before your handler
runs. Five of its handlers are marked `/* Implement this */` that you need to implement.
The sixth, `DELETE /api/user`, is written for you as an example.

`src/lib/csvuserdatabase.ts` holds the users and is already written, so call its
methods instead of touching the csv file yourself. It creates
`userdatabase.csv` on the first write, and the tests write to
`testuserdatabase.csv` instead, as set in `vitest.config.ts`.

## What to do:

1. Run `npm install`.
2. Read `src/routes/user/index.ts`, `src/lib/csvuserdatabase.ts`, and
   `test/routes/users.test.ts`.
3. Run `npm run test`. 9 of the 85 tests pass before you write anything.
4. Implement the five handlers until all 85 tests pass. To try the API by hand,
   run `npm run dev` in one window and `./curl-api-examples.sh` in another.
5. Run `npm run lint` and `npm run formatcheck` and fix what they report.
6. Commit your changes, then follow Submission below.

## Linting and formatting:

For this project, we have set up ESLint and Prettier as per `eslint.config.js`
and `.prettierrc`. You may add additional rules, but you may not remove any.

When you're done, running `npm run formatcheck` and `npm run lint`
should not output any errors.

## Submission

You may not make changes to the tests file we provide.
Follow the submission instructions posted on Canvas.

## Hints

You should first read the provided .ts files.
Your main work will be in `src/routes/user/index.ts`

Authentication is out of the scope of this assignment.

For this project, all requests are sent via JSON in the body, and all responses use JSON.
For the required format of the requests/responses, read the provided unit tests.

Passwords must never be stored in the clear. Hash them with
[bcrypt](https://www.npmjs.com/package/bcrypt), which is already a dependency of
this project, both when a user is created and when a PUT request supplies a new
password. A user's password must never appear in a response.

Note that a user's name is both a field of the user object and the key under
which `src/lib/csvuserdatabase.ts` stores that object in its `byName` map. If you
let a PUT request rename a user, keep the two consistent, or the old name will
come back the next time the server starts.

We provide a script that shows how to interact with the API via curl.
When run, you should see this output:

```
deleting user database...
{
   "message" : "user database deleted"
}
creating user jdoe...
{
   "id" : 0,
   "message" : "new user created"
}
getting information about user 0...
{
   "fullname" : "Jane Doe",
   "id" : 0,
   "name" : "jdoe"
}
get list of all users
{
   "users" : [
      {
         "id" : 0,
         "name" : "jdoe"
      }
   ]
}
```

# Submission

When done, prepare a presentation (no more than 5 slides) and record
a video of yourself narrating your presentation; no more than 4 minutes.
These limits will be strictly enforced.
In your narrated presentation, discuss

- what this exercise was about (a synopsis)
- what you learned about REST APIs
- how you used fastify to implement them
- describe whether or not you made use of generative AI in creating your solution
