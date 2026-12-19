/*
 * Database access functions for users.
 * Abstracts drizzle-specific code away from route handlers.
 */
import { db } from './index.js';
import { user, vote } from './schema.js';
import { eq, count } from 'drizzle-orm';

/**
 * count users
 * use drizzle count to get row numbers
 * dont need raw sql strings
 */
export async function countUsers() {
  /* Implement this */
  const result = await db.select({ count: count() }).from(user);
  return result[0].count;
}
/**
 * list users
 * list all the users from page and limit
 * when listing user limit by number of users per page
 * offset = page - 1 * limit
 * ?ordering?
 */
export async function listUsers(page: number, limit: number) {
  /* Implement this */
  const result = await db
    .select()
    .from(user)
    .limit(limit)
    .offset((page - 1) * limit);
  return result;
}
/**
 * find user by id,
 * given id find user
 *
 */
export async function findUserById(id: number) {
  /* Implement this */
  const found = await db.select().from(user).where(eq(user.id, id));
  return found[0];
}

export async function findUserByUsername(username: string) {
  /* Implement this */
  const found = await db.select().from(user).where(eq(user.username, username));
  return found[0];
}
/**
 * insert user
 * ?create new user?
 * inserting user into the database
 */
export async function insertUser(values: {
  username: string;
  admin: boolean;
  fullname: string;
  email: string;
  password: string;
}) {
  /* Implement this */
  const in_user = await db
    .insert(user)
    .values(values)
    .returning({ id: user.id });
  return in_user[0].id;
}
/**
 * updateUser
 * update user info
 * find by id, update if info given
 */
export async function updateUser(
  id: number,
  values: {
    username?: string;
    admin?: boolean;
    fullname?: string;
    email?: string;
    password?: string;
  },
) {
  /* Implement this */
  // find by id in db
  const found = await findUserById(id);
  if (!found) {
    return undefined;
  }
  const result = await db
    .update(user)
    .set(values)
    .where(eq(user.id, id))
    .returning();
  // Return updated user
  return result[0];
}
/**
 * remove user from database
 * from id find user, error checks, delete info
 */
export async function deleteUser(id: number) {
  /* Implement this */
  const found = await findUserById(id);
  if (!found) {
    return undefined;
  }
  return await db.transaction(async (tx) => {
    // Delete votes belonging to this user first
    await tx.delete(vote).where(eq(vote.userid, id));

    // Then delete the user
    const result = await tx.delete(user).where(eq(user.id, id)).returning();

    return result[0];
  });
}
/**
 * find user in userbase by email
 * emails are unique and cannot be duplicated
 */
export async function findUserByEmail(email: string) {
  const result = await db.select().from(user).where(eq(user.email, email));

  return result[0];
}
