/*
 * API Stage 2.
 */
import {
  FastifyPluginAsync,
  FastifyReply as _currently_unused1,
} from 'fastify';
import fastifyJwt from '@fastify/jwt';
import {
  registerRefreshTokenRecord as _currently_unused2,
  lookupRefreshTokenRecord as _currently_unused3,
  revokeTokenFamilyRecords,
  revokeRefreshTokenRecord,
  lookupRefreshTokenRecord,
  registerRefreshTokenRecord,
  // RefreshTokenRecord,
} from './refresh_tokens.js';
import UserDBFactory from '../../lib/csvuserdatabase.js';
import _bcrypt from 'bcrypt'; // underscored to avoid typescript error
import { config } from '../../config.js';

// begin typescript declarations
// payload of a JWT access token; doubles as .user property of the request, see below
type AccessPayload = {
  id: number; // user id
  sub: string; // user name
  role: string; // role: user/admin
  iat: number; // issued-at time
  exp: number; // expires at time
};

// payload of a JWT refresh token
// Commented out to avoid typescript compile error
type RefreshPayload = {
  sub: string; // user name
  jti: string; // jwt token id
  scope: string[]; // scope to denote this is a refresh token
  iat: number; // issued-at time
  exp: number; // expires at time
};
//

declare module '@fastify/jwt' {
  // as per https://github.com/fastify/fastify-jwt?tab=readme-ov-file#typescript-1
  interface FastifyJWT {
    user: AccessPayload;
  }
  // Extend the JWT interface so TypeScript knows about the fastify.jwt.access
  // and fastify.jwt.refresh methods that are added by @fastify/jwt.
  interface JWT {
    access: JWT;
    refresh: JWT;
  }
}

declare module 'fastify' {
  // TS definitions for the mustbeauthenticated and mustbeadmin decorators
  interface FastifyInstance {
    mustbeauthenticated: (
      request: FastifyRequest,
      reply: FastifyReply,
    ) => Promise<void>;
    mustbeadmin: (
      request: FastifyRequest,
      reply: FastifyReply,
    ) => Promise<void>;
  }

  // the fastify request object is augmented with an .accessVerify method
  // and a .user property
  interface FastifyRequest {
    accessVerify<T extends object = object>(): Promise<T>;
    user: AccessPayload;
  }
}

// end typescript declarations
// begin JSON schema declarations

/* JSON schemas used for various requests. */
const newUserRequestSchema = {
  body: {
    type: 'object',
    properties: {
      username: { type: 'string', minLength: 1 },
      fullname: { type: 'string' },
      password: { type: 'string', minLength: 8 },
    },
    additionalProperties: false,
  },
};

const userInfoSchema = {
  body: {
    type: 'object',
    properties: {
      username: { type: 'string', minLength: 1 },
      fullname: { type: 'string' },
      id: { type: 'integer' },
      admin: { type: 'boolean' },
    },
    additionalProperties: false,
  },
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

const userdb = UserDBFactory(config.db.filename);

const user: FastifyPluginAsync = async (fastify, _opts): Promise<void> => {
  // The 'access' instance signs/verifies access tokens.
  // Stored at fastify.jwt.access; request.accessVerify() reads
  // Authorization: Bearer automatically.
  // See https://github.com/fastify/fastify-jwt?tab=readme-ov-file#sign
  await fastify.register(fastifyJwt, {
    secret: config.auth.access_token_secret,
    namespace: 'access', // fastify.jwt.access = JWT instance
    jwtVerify: 'accessVerify', // renames request.jwtVerify -> request.accessVerify
    sign: { expiresIn: config.auth.access_token_expiration },
  });

  /* Implement this:
   * register a second instance 'fastify.jwt.refresh' (like above)
   * with namespace 'refresh', using config.auth.refresh_token_secret and expiration.
   */
  await fastify.register(fastifyJwt, {
    secret: config.auth.refresh_token_secret,
    namespace: 'refresh',
    sign: { expiresIn: config.auth.refresh_token_expiration },
  });

  // Decorate the fastify object with a method 'mustbeauthenticated' that
  // can then be invoked as a preHandler, see
  // https://fastify.dev/docs/latest/Reference/Lifecycle/
  // and https://fastify.dev/docs/latest/Reference/Decorators/
  fastify.decorate('mustbeauthenticated', async (_request, _reply) => {
    /* Implement this by calling accessVerify and setting request.user
     * If the access token is invalid, throw 401 using fastify.httpErrors.unauthorized
     */
    try {
      _request.user = await _request.accessVerify<AccessPayload>();
    } catch {
      throw fastify.httpErrors.unauthorized();
    }
  });
  /**
   * mustbeadmin declared in fastifyInstance,
   * so does not use request or reply, it simply is method/property
   * of the instance, so just check the role specifically
   */
  fastify.decorate('mustbeadmin', async (_request, _reply) => {
    /* Implement this by throwing httpErrors.forbidden if the user is not an admin */

    const test = await _request.user.role;
    if (test !== 'admin') {
      throw fastify.httpErrors.forbidden();
    }
  });

  /* Get list of all users. Admin only. */
  /**
   * add a prehandler property, different from add hook to access the
   * fastify instance methods mustbeadmin and mustbeauthenticated to
   * get all users and preturn them
   */
  fastify.get(
    '/',
    // Add preHandler here
    {
      preHandler: [fastify.mustbeauthenticated, fastify.mustbeadmin],
    },
    async (_req, _res) => {
      /* Implement this. Return the user list in [{ id, username }] format. */
      const db = await userdb;
      const users = Array.from(db.byId.values()).map((user) => ({
        username: user.name,
        fullname: user.fullname,
        id: user.id,
        admin: user.admin,
      }));
      /**
 * const userInfoSchema = {
  body: {
    type: 'object',
    properties: {
      username: { type: 'string', minLength: 1 },
      fullname: { type: 'string' },
      id: { type: 'integer' },
      admin: { type: 'boolean' },
    },
    additionalProperties: false,
  },
};
 */
      return { users };
    },
  );

  /* Get information about a single user.
   * User may obtain only their own user info records.
   * Admins may obtain all records.
   */
  /**
   * check to see if the user trying to access is an admin or not, if they have been authenticated or not
   * if admin return user
   * if not admin, and not that user throw error
   * if not admin but is user return user info records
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
    async (_req, _res) => {
      /* Implement this to perform the necessary access control checks
       * and return an object conforming to userInfoSchema if they
       * check out.
       */
      const db = await userdb;
      const usid = _req.params.id; // id provided by user in req
      const testUser = db.getById(usid); // user found in database from usid
      const curr = _req.user;
      // checks if user exists in database
      if (!testUser) {
        throw fastify.httpErrors.notFound();
      }
      // checks if user is admin and id does not match
      if (curr.role !== 'admin' && usid !== curr.id) {
        throw fastify.httpErrors.forbidden();
      }
      // if admin  or user return user
      return {
        username: testUser.name,
        fullname: testUser.fullname,
        id: testUser.id,
        admin: testUser.admin,
      };
    },
  );
  /* Implement this by validating the password
   * and returning an access token and refresh token if successful.
   *
   * Note: this may share logic with the POST /user endpoint where
   * newly created users are logged in.
   *
   * Note: this may share logic with when a refresh token is used.
   */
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
    /**
     * add logout schema
     *
     */

    /**
     * takes username and password and logs in the user
     * add user to db
     * check if password is valid
     * if so, add user to db and return token
     * if not, throw error
     *
     */
    async (_req, _res) => {
      const db = await userdb;
      const newUser = _req.body;
      const founduser = db.getByName(newUser.username);
      //Authenticate a regular user or admin using a password and return access and refresh tokens
      // check if usernamne exists
      if (!founduser) {
        throw fastify.httpErrors.unauthorized('invalid username or password');
      }
      //const hashPass = await _bcrypt.hash(newUser.password, 10);
      // check if valid password
      const passCheck = await _bcrypt.compare(
        newUser.password,
        founduser.password,
      );
      if (!passCheck) {
        throw fastify.httpErrors.unauthorized('invalid username or password');
      }
      const role = founduser.admin ? 'admin' : 'user';
      // create access token, mustauth and mustadmin
      // follow access token schema
      const accessToken = fastify.jwt.access.sign({
        id: founduser.id,
        sub: founduser.name,
        role,
      });
      //add to token record
      const refreshRec = registerRefreshTokenRecord(
        founduser.name,
        founduser.id!,
        role,
        config.auth.refresh_token_expiration,
      );
      // create refresh token, refresh token schema
      const refresh_token = fastify.jwt.refresh.sign({
        sub: founduser.name,
        jti: refreshRec.tokenId,
        scope: ['refresh'],
      });
      // send token
      _res.setCookie('refresh_token', refresh_token, {
        httpOnly: true,
        sameSite: 'strict',
        path: '/api/user/refresh',
      });
      // return token
      return {
        rotated: false,
        accessToken,
        accessExpiresInSec: config.auth.access_token_expiration,
        refreshExpiresInSec: config.auth.refresh_token_expiration,
      };
    },
  );
  /**
   * add logout schema
   *
   */
  fastify.post('/logout', async (_req, res) => {
    res.clearCookie(config.auth.refresh_cookie_name, {
      path: `${fastify.prefix}/refresh`,
    });
    return res.code(204).send();
  });

  // Clients call /refresh when the short-lived access token expires (or is about to).
  // Either reactively (got a 401, refresh, retry) or proactively (check exp claim, refresh
  // before it expires). The refresh token's lifetime is the real session duration.
  fastify.post('/refresh', async (_req, _res) => {
    /* Implement this.
     * - retrieve refresh token from req.cookies
     * - decode + verify it
     * - look up refresh token record via lookupRefreshTokenRecord
     * - if already revoked, revoke family
     * - revoke the refresh token
     * - Call registerRefreshTokenRecord to register new one
     * - issue new access token and return both access and refresh to client
     */

    // get refresh token from req.cookies
    const refresh_token = _req.cookies.refresh_token;
    // does given token exist from request
    if (!refresh_token) {
      throw fastify.httpErrors.unauthorized('missing refresh cookie');
    }
    // decode, verify
    //const decoded = fastify.jwt.refresh.verify(refresh_token);

    let decoded: RefreshPayload;

    try {
      decoded = fastify.jwt.refresh.verify<RefreshPayload>(refresh_token);
    } catch {
      throw fastify.httpErrors.unauthorized();
    }
    const record = lookupRefreshTokenRecord(decoded.jti);
    // lookip to see if token is in record
    if (!record) {
      throw fastify.httpErrors.unauthorized('token is not in record');
    }
    // if token revoked, revoke family
    if (record.revoked) {
      //revoke family if record is revoked
      revokeTokenFamilyRecords(record.familyId);

      throw fastify.httpErrors.unauthorized('refresh token reuse detected');
    }
    // revoke refresh
    revokeRefreshTokenRecord(record.tokenId);
    // call register refresh token record to register new token
    const newRecord = registerRefreshTokenRecord(
      record.sub,
      record.id,
      record.role,
      config.auth.refresh_token_expiration,
      record.familyId,
    );
    // issue new access token and return both access and refresh to client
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
    _res.setCookie('refresh_token', newRef, {
      httpOnly: true,
      sameSite: 'strict',
      path: '/api/user/refresh',
    });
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
    async (_req, _res) => {
      /* Implement this.
       * Add new user to user db (hashing the password)
       * Log user in by issues refresh + access token.
       * Reuses code with /login endpoint
       */
      // add a new user to db and hash password
      const db = await userdb;
      // check if user already exists
      const newUser = _req.body;
      if (db.getByName(newUser.username)) {
        throw fastify.httpErrors.conflict('user already exists');
      }

      // new user schema from before, empty values error
      if (!newUser.username || !newUser.password) {
        throw fastify.httpErrors.badRequest('missing information');
      }
      const hashPass = await _bcrypt.hash(newUser.password, 10);
      const id = await db.add({
        name: newUser.username,
        fullname: newUser.fullname,
        password: hashPass,
        admin: false,
      });
      _res.header('Location', `/api/user/${id}`);
      // log the user in by refresh and access token
      const role = 'user';

      const accessToken = fastify.jwt.access.sign({
        id,
        sub: newUser.username,
        role,
      });

      const refreshRecord = registerRefreshTokenRecord(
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

      _res.setCookie('refresh_token', refresh_token, {
        httpOnly: true,
        sameSite: 'strict',
        path: '/api/user/refresh',
      });

      return _res.code(201).send({
        rotated: false,
        accessToken,
        accessExpiresInSec: config.auth.access_token_expiration,
        refreshExpiresInSec: config.auth.refresh_token_expiration,
      });
      // use /login endpoint
    },
  );

  /*
   * Update user profile.  User may update only their own profile;
   * admin may update all profiles.
   */
  fastify.put<{
    Params: { id: number };
    Body: {
      username: string;
      fullname: string;
      password: string;
    };
  }>(
    '/:id',
    {
      schema: {
        ...idSchema,
        ...newUserRequestSchema,
        response: {
          200: {
            ...messageSchema,
          },
        },
      },
      // Add preHandler here
      //preHandler for auth and admin check
      preHandler: [fastify.mustbeauthenticated],
    },
    async (_req, _res) => {
      /* Implement this.
       * - Check authentication and retrieve user
       * - update user object properties (username, fullname, password)
       *   as given
       * - save new user.
       * - be careful to throw httpErrors.conflict if .save fails with
       *   'duplicate user name'
       */
      // check authentication of user
      // check auth and retrieve user
      const db = await userdb;
      const id = _req.params.id;
      const username = _req.body.username;
      const password = _req.body.password;
      const fullname = _req.body.fullname;
      const curr = db.getById(id);

      if (!curr) {
        throw fastify.httpErrors.notFound('user does not exist');
      }
      // if user already exists
      /* make sure that inputs are valid, no repeats
      if (!_req.body.username && !_req.body.password) {
        throw fastify.httpErrors.badRequest(
          'invalid input'
        );
      }
        */

      // throw conflict duplicate user error
      // only the user or admin can change
      if (_req.user.role !== 'admin' && _req.user.id !== id) {
        throw fastify.httpErrors.forbidden();
      }
      // save new user
      // update username if supplied
      const oldName = curr.name;
      if (username !== undefined && username !== curr.name) {
        const testU = db.getByName(username);
        if (testU && testU.id !== curr.id) {
          throw fastify.httpErrors.conflict('duplicate user name');
        }
        curr.name = _req.body.username;
      }

      // update fullname if supplied
      if (fullname !== undefined) {
        curr.fullname = _req.body.fullname;
      }

      // hash new password if supplied
      if (password !== undefined) {
        curr.password = await _bcrypt.hash(_req.body.password, 10);
      }
      try {
        await db.save();
      } catch (err) {
        curr.name = oldName;
        if (
          err instanceof Error &&
          err.message.includes('duplicate user name')
        ) {
          throw fastify.httpErrors.conflict('duplicate user name');
        }

        throw err;
      }
      //_res.header('L')
      return {
        message: 'user updated',
      };
    },
  );

  /* Delete user. */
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
    async (_req, _res) => {
      /* Implement this.
       * - check authentication
       * - delete user if successful
       */
      // check auth
      const db = await userdb;
      const id = _req.params.id;
      const curr = db.getById(id);
      // check if user exists
      if (!curr) {
        throw fastify.httpErrors.notFound('user not in database');
      }
      if (_req.user.role !== 'admin' && _req.user.id !== id) {
        throw fastify.httpErrors.forbidden('not authorized to delete user');
      }
      // delete user if applicaple
      await db.delete(id);

      return _res.code(200).send({
        message: 'user deleted',
      });
    },
  );

  /* Delete the entire user database. Admin only. */
  fastify.delete(
    '/',
    {
      preHandler: [fastify.mustbeauthenticated, fastify.mustbeadmin],
    },
    async (_req, _res) => {
      (await userdb).clear();
      return { message: 'user database deleted' };
    },
  );
};

export default user;
