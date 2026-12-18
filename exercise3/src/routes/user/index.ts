import { FastifyPluginAsync } from 'fastify';
import UserDBFactory from '../../lib/csvuserdatabase.js';
import { resolve } from 'path';
// You will need this once you implement password hashing
import bcrypt from 'bcrypt';

const userdb = UserDBFactory(process.env.USER_DB_FILE || 'userdatabase.csv');

const bodySchema = {
  body: {
    type: 'object',
    properties: {
      name: { type: 'string', minLength: 1 },
      fullname: { type: 'string' },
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

const user: FastifyPluginAsync = async (fastify, _opts): Promise<void> => {
  // Retrieve a collection of users; include [id, name] for each
  //Get all users from the database and return only each user's id and name.
  fastify.get('/', async (_req, _res) => {
    /* Implement this */
    //retreive the data base that contains all the users
    const db = await userdb;
    //the interface has get by name and get by id
    //get every user from data base but only id and name
    const users = Array.from(db.byId.values()).map((user) => ({
      id: user.id,
      name: user.name
    }));
      

    return {users} //returns all user for return to {id, name}
    
  });

  // Retrieve info about a user by id
  fastify.get<{
    Params: { id: number };
  }>(
    '/:id',
    {
      schema: {
        ...idSchema,
      },
    },
    async (_req, _res) => {
      const db = await userdb;
      // retrive by id num
      const user = db.getById(_req.params.id);

      if (!user) {
        return _res.code(404).send({
          message: 'user not found',
        });
      }
      return {
        id: user.id,
        name: user.name,
        fullname: user.fullname
      };
    },
  );

  // Create a new user
  fastify.post<{
    Body: {
      name: string;
      fullname: string;
      password: string;
    };
  }>(
    '/',
    {
      schema: {
        ...bodySchema,
        response: {
          201: {
            type: 'object',
            properties: {
              id: { type: 'number' },
              message: { type: 'string' },
            },
          },
        },
      },
    },
    async (_req, _res) => {
      /* Implement this */
      //check if user is valid entry
      const db = await userdb;
      // request body which has id, name, pass
      const new_user = _req.body;
      //errors if repeat
      if (db.getByName(new_user.name)){
        return _res.code(409).send({
          message: `user with user ${new_user.name} already exists`
        });
      }
      // empty name error doesnt need checked bc schema catches
      // tests that attempts to create incomplete users are rejected 12ms
      if (!new_user.name) {
        return _res.code(400).send({
          message: `User not added, no name provided`
        });
      }
      // ?check password viability?
      // check if both are not there
      if (!new_user.name && !new_user.password){
        return _res.code(400).send({
          message: `User not added, missing name and password`
        });
      }
      // × tests that attempts to create users w/o password are rejected
      if (!new_user.password){
        return _res.code(400).send({
          message: `User not added, no password provided`
        });
      }
      //  hash the password
      const hashedPassword = await bcrypt.hash(new_user.password, 10);
      // add user to data base
      const id = await db.add({
        name: new_user.name,
        fullname: new_user.fullname,
        password: hashedPassword
      });
      _res.header('Location', `/api/user/${id}`);

      return _res.code(201).send({
        id,
        message: 'new user created',
      })
    },
  );

  // Update a user
  fastify.put<{
    Params: { id: number };
    Body: {
      name: string;
      fullname: string;
      password: string;
    };
  }>(
    '/:id',
    {
      schema: {
        ...idSchema,
        ...bodySchema,
      },
    },
    async (_req, _res) => {
      /* Implement this */
      // retreive database
      const db = await userdb;
      // store new info from request
      const update = _req.body
      // retreive current user
      const curr = db.getById(_req.params.id);
      // error check for duplicates
      if (!curr) {
        return _res.code(404).send({
          message: 'user not found',
        });
      }
      //error for duplicate password
      if (db.getByName(update.name)) {
        const newp = update.password;
        if (newp === db.getByName(update.name).password){
          return _res.code(404).send({
            message: `Error could not update password, duplicate password`
          });
        }
      }
      // ?check for valid input?
      if (_req.body.name !== undefined) {
        db.byName.delete(curr.name);

        curr.name = _req.body.name;
        
        db.byName.set(curr.name, curr);
      }

      if (_req.body.fullname !== undefined) {
        curr.fullname = update.fullname;
      }

      if (update.password !== undefined) {
        curr.password = await bcrypt.hash(_req.body.password, 10);
      }

      await db.save();

      return _res.code(200).send({
        message: 'user updated',
      });
    }
     
  );

  // Delete a user by id
  fastify.delete<{
    Params: { id: number };
  }>(
    '/:id',
    {
      schema: {
        ...idSchema,
      },
    },
    async (_req, _res) => {
      /* Implement this */
      // get user by id
      const db = await userdb;
      // error if user by id does not exist 
      if (!db.getById(_req.params.id)) {
        return _res.code(404).send({
          message: `User not deleted, user does not exist under this name`
        });
      }
      // delete all user info
      db.delete(_req.params.id);
      // send response
      
      return _res.code(200).send({
        message: 'user deleted',
      });
    },
  );

  // Issuing a DELETE request to /user deletes the entire user database
  fastify.delete('/', async (_req, _res) => {
    (await userdb).clear();
    return { message: 'user database deleted' };
  });
};

export default user;
