/*
 * Starter code for stage 3
 */

/*
 * Implementation of /user API using a database
 */
import { FastifyPluginAsync } from 'fastify';
import {
  registerRefreshTokenRecord,
  lookupRefreshTokenRecord,
  revokeTokenFamilyRecords,
  revokeRefreshTokenRecord,
} from './refresh_tokens.js';
import bcrypt from 'bcrypt';
import { config } from '../../config.js';
import {
  countUsers,
  deleteUser,
  findUserByEmail,
  findUserById,
  findUserByUsername,
  insertUser,
  listUsers,
  updateUser,
} from '../../db/users.js';

// begin typescript declarations
type RefreshPayload = {
  sub: string; // user name
  jti: string; // jwt token id
  scope: string[]; // scope to denote this is a refresh token
  iat: number; // issued-at time
  exp: number; // expires at time
};

// end typescript declarations
// begin JSON schema declarations

/* JSON schemas used for various requests. */
const newUserRequestSchema = {
  body: {
    type: 'object',
    properties: {
      username: { type: 'string', minLength: 1 },
      fullname: { type: 'string' },
      email: { type: 'string' },
      password: { type: 'string', minLength: 8 },
    },
    additionalProperties: false,
  },
};

const userUpdateRequestSchema = {
  body: {
    type: 'object',
    properties: {
      username: { type: 'string', minLength: 1 },
      fullname: { type: 'string' },
      admin: { type: 'boolean' },
      email: { type: 'string' },
      password: { type: 'string', minLength: 8 },
    },
    additionalProperties: false,
  },
};

const userInfoSchema = {
  type: 'object',
  properties: {
    username: { type: 'string', minLength: 1 },
    fullname: { type: 'string' },
    email: { type: 'string' },
    id: { type: 'integer' },
    admin: { type: 'boolean' },
    createdAt: { format: 'date-time' },
  },
  additionalProperties: false,
};

const loginSchema = {
  body: {
    type: 'object',
    properties: {
      username: { type: 'string', minLength: 1 },
      password: { type: 'string', minLength: 8 },
    },
    additionalProperties: false,
  },
};

const idSchema = {
  params: {
    type: 'object',
    properties: {
      id: { type: 'integer' },
    },
    required: ['id'],
  },
};

const usersListResponseSchema = {
  type: 'object',
  properties: {
    users: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          id: { type: 'integer' },
          username: { type: 'string' },
          fullname: { type: 'string' },
          email: { type: 'string' },
          admin: { type: 'boolean' },
        },
      },
    },
    count: { type: 'integer' } /* total number of users */,
  },
  required: ['users', 'count'],
};

const usersListQuerySchema = {
  querystring: {
    type: 'object',
    properties: {
      page: { type: 'integer', minimum: 1, default: 1 },
      limit: { type: 'integer', minimum: 1, default: 10 },
    },
    additionalProperties: false,
  },
};

const messageSchema = {
  type: 'object',
  properties: {
    message: { type: 'string' },
  },
  required: ['message'],
  additionalProperties: false,
};

const accessTokenReturnSchema = {
  type: 'object',
  properties: {
    rotated: { type: 'boolean' },
    accessToken: { type: 'string' },
    accessExpiresInSec: { type: 'number' },
    refreshExpiresInSec: { type: 'number' },
  },
  required: [
    'accessToken',
    'accessExpiresInSec',
    'refreshExpiresInSec',
    'rotated',
  ],
  additionalProperties: false,
};

// end JSON schema declarations

const userapi: FastifyPluginAsync = async (fastify, _opts): Promise<void> => {
  const refreshCookieOptions = {
    path: `${fastify.prefix}/refresh`,
    httpOnly: true,
    sameSite: 'lax' as const,
  };

  /* Get list of all users.
   * Admin only.
   * Should support pagination via page and limit query params.
   * Should include a total return count.
   * See usersListResponseSchema.
   */
  fastify.get<{ Querystring: { page?: number; limit?: number } }>(
    '/',
    {
      schema: {
        ...usersListQuerySchema,
        response: {
          200: {
            ...usersListResponseSchema,
          },
        },
      },
      preHandler: [fastify.mustbeauthenticated, fastify.mustbeadmin],
    },
    async (req, _res) => {
      /* Implement this. */
      // if params are provided, if not default
      const page = req.query.page ?? 1;
      const limit = req.query.limit ?? 10;
      const users = await listUsers(page, limit);
      const count = await countUsers();
      return {
        users,
        count,
      };
    },
  );

  /* Get information about a single user.
   * User may obtain only their own user info, but not their current hashed password.
   * Admins may obtain all records.
   */
  fastify.get<{
    Params: { id: number };
  }>(
    '/:id',
    {
      schema: {
        ...idSchema,
        response: {
          200: {
            ...userInfoSchema,
          },
        },
      },
      preHandler: [fastify.mustbeauthenticated],
    },
    async (req, _res) => {
      /* Implement this to perform the necessary access control checks
       * and return an object conforming to userInfoSchema if they
       * check out.
       */
      // get user by the id
      const curr = await findUserById(req.params.id);
      const user = await req.user;
      if (!curr) {
        // user not in db
        throw fastify.httpErrors.notFound();
      }
      // check if admin or if user is correct
      if (user.role !== 'admin' && user.id !== req.params.id) {
        throw fastify.httpErrors.forbidden();
      }
      // if user return all info except password
      // if admin return all
      return {
        id: curr.id,
        username: curr.username,
        fullname: curr.fullname,
        admin: curr.admin,
        createdAt: curr.createdAt,
      };
    },
  );

  fastify.post<{
    Body: {
      username: string;
      password: string;
    };
  }>(
    '/login',
    {
      schema: {
        ...loginSchema,
        response: {
          200: { ...accessTokenReturnSchema },
        },
      },
    },
    async (req, res) => {
      /* Implement this by validating the password
       * and returning an access token and refresh token if successful.
       *
       * Note: this may share logic with the POST /user endpoint where
       * newly created users are logged in.
       *
       * Note: this may share logic with when a refresh token is used.
       */
      const newUser = req.body;
      const foundUser = await findUserByUsername(newUser.username);
      // check if username exists
      if (!foundUser) {
        throw fastify.httpErrors.unauthorized('invalid username or password');
      }
      const passCheck = await bcrypt.compare(
        newUser.password,
        foundUser.password,
      );

      if (!passCheck) {
        throw fastify.httpErrors.unauthorized('invalid username or password');
      }
      const role = foundUser.admin ? 'admin' : 'user';
      // create access token, mustauth and mustadmin
      // follow access token schema
      const accessToken = fastify.jwt.access.sign({
        id: foundUser.id,
        sub: foundUser.username,
        role,
      });
      //add to token record
      const refreshRec = await registerRefreshTokenRecord(
        fastify.redis,
        foundUser.username,
        foundUser.id,
        role,
        config.auth.refresh_token_expiration,
      );
      // create refresh token, refresh token schema
      const refresh_token = fastify.jwt.refresh.sign({
        jti: refreshRec.tokenId,
        sub: foundUser.username,
        scope: ['refresh'],
      });
      // send token
      res.setCookie(
        config.auth.refresh_cookie_name,
        refresh_token,
        refreshCookieOptions,
      );
      // return token
      return {
        rotated: false,
        accessToken,
        accessExpiresInSec: config.auth.access_token_expiration,
        refreshExpiresInSec: config.auth.refresh_token_expiration,
      };
    },
  );

  fastify.post('/logout', async (_req, res) => {
    // The refresh cookie is path-scoped to /refresh, so logout may not receive
    // it on the request. Sending a matching clear-cookie response removes it
    // from the browser regardless.
    res.clearCookie(config.auth.refresh_cookie_name, refreshCookieOptions);
    return res.code(204).send();
  });

  // Clients call /refresh when the short-lived access token expires (or is about to).
  // Either reactively (got a 401, refresh, retry) or proactively (check exp claim, refresh
  // before it expires). The refresh token's lifetime is the real session duration.
  fastify.post('/refresh', async (req, res) => {
    /* Implement this.
     * - retrieve refresh token from req.cookies
     * - decode + verify it
     * - look up refresh token record via lookupRefreshTokenRecord
     * - if already revoked, revoke family
     * - revoke the refresh token
     * - Call registerRefreshTokenRecord to register new one
     * - issue new access token and return both access and refresh to client
     */
    // retrieve refresh token from req.cookies
    const refresh_token = req.cookies[config.auth.refresh_cookie_name];
    if (!refresh_token) {
      throw fastify.httpErrors.unauthorized('missing refresh cookie');
    }
    // decode + verify
    let decoded: RefreshPayload;

    try {
      decoded = fastify.jwt.refresh.verify<RefreshPayload>(refresh_token);
    } catch {
      throw fastify.httpErrors.unauthorized();
    }
    const record = await lookupRefreshTokenRecord(fastify.redis, decoded.jti);
    // lookup token record if revoked, revoke fam
    if (!record) {
      throw fastify.httpErrors.unauthorized('token is not in record');
    }
    if (
      !decoded.scope?.includes('refresh') ||
      decoded.sub !== record.sub ||
      record.expiresAt <= Math.floor(Date.now() / 1000)
    ) {
      throw fastify.httpErrors.unauthorized('invalid refresh token');
    }
    if (record.revoked) {
      //revoke family if record is revoked
      await revokeTokenFamilyRecords(fastify.redis, record.familyId);

      throw fastify.httpErrors.unauthorized('refresh token reuse detected');
    }
    // revoke ref token
    if (
      record.revoked ||
      !(await revokeRefreshTokenRecord(fastify.redis, record.tokenId))
    ) {
      await revokeTokenFamilyRecords(fastify.redis, record.familyId);
      throw fastify.httpErrors.unauthorized('refresh token reuse detected');
    }
    // register new token
    const newRecord = await registerRefreshTokenRecord(
      fastify.redis,
      record.sub,
      record.id,
      record.role,
      config.auth.refresh_token_expiration,
      record.familyId,
    );
    const newRef = fastify.jwt.refresh.sign({
      sub: newRecord.sub,
      jti: newRecord.tokenId,
      scope: ['refresh'],
    });
    // new access token
    const accessToken = fastify.jwt.access.sign({
      id: record.id,
      sub: record.sub,
      role: record.role,
    });
    // issue new token and return both to client
    res.setCookie(
      config.auth.refresh_cookie_name,
      newRef,
      refreshCookieOptions,
    );
    return {
      rotated: true,
      accessToken,
      accessExpiresInSec: config.auth.access_token_expiration,
      refreshExpiresInSec: config.auth.refresh_token_expiration,
    };
  });

  /*
   * Create a new user and log them in.
   * New users are never admins.
   */
  fastify.post<{
    Body: {
      username: string;
      fullname: string;
      password: string;
      email: string;
    };
  }>(
    '/',
    {
      schema: {
        ...newUserRequestSchema,
        response: {
          201: {
            ...accessTokenReturnSchema,
          },
        },
      },
    },
    async (req, res) => {
      /* Implement this.
       * Add new user to user db (hashing the password)
       * Log user in by issues refresh + access token.
       * Reuses code with /login endpoint
       */
      // add new user to db
      const newUser = req.body;
      const found = await findUserByUsername(newUser.username);
      if (found) {
        throw fastify.httpErrors.conflict('user already exists');
      }
      // new user schema from before, empty values error

      const foundEmail = await findUserByEmail(newUser.email);

      if (foundEmail) {
        throw fastify.httpErrors.conflict('duplicate email');
      }
      const hashPass = await bcrypt.hash(newUser.password, 10);

      const id = await insertUser({
        username: newUser.username,
        admin: false,
        fullname: newUser.fullname,
        email: newUser.email,
        password: hashPass,
      });
      res.header('Location', `/api/user/${id}`);
      // log the user in by refresh and access token
      const role = 'user';

      const accessToken = fastify.jwt.access.sign({
        id,
        sub: newUser.username,
        role,
      });

      const refreshRecord = await registerRefreshTokenRecord(
        fastify.redis,
        newUser.username,
        id,
        role,
        config.auth.refresh_token_expiration,
      );

      const refresh_token = fastify.jwt.refresh.sign({
        sub: newUser.username,
        jti: refreshRecord.tokenId,
        scope: ['refresh'],
      });

      res.setCookie(
        config.auth.refresh_cookie_name,
        refresh_token,
        refreshCookieOptions,
      );

      return res.code(201).send({
        rotated: false,
        accessToken,
        accessExpiresInSec: config.auth.access_token_expiration,
        refreshExpiresInSec: config.auth.refresh_token_expiration,
      });
    },
  );

  /*
   * Update user profile.  User may update only their own profile;
   * admin may update all profiles.
   */
  fastify.put<{
    Params: { id: number };
    Body: {
      admin?: boolean;
      username?: string;
      fullname?: string;
      password?: string;
      email?: string;
    };
  }>(
    '/:id',
    {
      schema: {
        ...idSchema,
        ...userUpdateRequestSchema,
        response: {
          200: {
            ...messageSchema,
          },
        },
      },
      preHandler: [fastify.mustbeauthenticated],
    },
    async (req, _res) => {
      /* Implement this.
       * - Check authentication and retrieve user
       * - update user object properties (username, fullname, password)
       *   as given
       * - save new user.
       * - be careful to throw httpErrors.conflict if .save fails with
       *   'duplicate user name'
       */
      const id = req.params.id;
      const username = req.body.username;
      const email = req.body.email;
      const curr = await findUserById(id);

      if (!curr) {
        throw fastify.httpErrors.notFound('user does not exist');
      }
      // throw conflict duplicate user error
      // only the user or admin can change
      if (req.user.role !== 'admin' && req.user.id !== id) {
        throw fastify.httpErrors.forbidden();
      }
      if (req.body.admin !== undefined && req.user.role !== 'admin') {
        throw fastify.httpErrors.forbidden('admin required');
      }
      // save new user
      // update username if supplied
      if (username !== undefined && username !== curr.username) {
        const testU = await findUserByUsername(username);
        if (testU && testU.id !== curr.id) {
          throw fastify.httpErrors.conflict('duplicate user name');
        }
      }
      if (email !== undefined && email !== curr.email) {
        const testU = await findUserByEmail(email);
        if (testU && testU.id !== curr.id) {
          throw fastify.httpErrors.conflict('duplicate email');
        }
      }

      const updates = { ...req.body };

      if (updates.password !== undefined) {
        updates.password = await bcrypt.hash(updates.password, 10);
      }
      await updateUser(id, updates);
      //_res.header('L')
      return {
        message: 'user updated',
      };
    },
  );

  /* Delete user.
   * In most real-world systems, users cannot delete themselves directly
   * via a REST API request due to compliance constraints - companies need
   * to keep records of past users, etc.
   */
  fastify.delete<{
    Params: { id: number };
  }>(
    '/:id',
    {
      schema: {
        ...idSchema,
      },
      preHandler: [fastify.mustbeauthenticated],
    },
    async (req, _res) => {
      /* Implement this.
       * - check authentication
       * - delete user if successful
       */
      const id = req.params.id;
      const curr = await findUserById(id);
      // check if user exists
      if (!curr) {
        throw fastify.httpErrors.notFound('user not in database');
      }
      if (req.user.role !== 'admin' && req.user.id !== id) {
        throw fastify.httpErrors.forbidden('not authorized to delete user');
      }
      // delete user if applicaple
      await deleteUser(id);

      return _res.code(200).send({
        message: 'user deleted',
      });
    },
  );
};

export default userapi;
