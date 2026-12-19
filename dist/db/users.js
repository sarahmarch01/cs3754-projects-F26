import { db } from './index.js';
import { user, vote } from './schema.js';
import { eq, count } from 'drizzle-orm';
export async function countUsers() {
    const result = await db.select({ count: count() }).from(user);
    return result[0].count;
}
export async function listUsers(page, limit) {
    const result = await db
        .select()
        .from(user)
        .limit(limit)
        .offset((page - 1) * limit);
    return result;
}
export async function findUserById(id) {
    const found = await db.select().from(user).where(eq(user.id, id));
    return found[0];
}
export async function findUserByUsername(username) {
    const found = await db.select().from(user).where(eq(user.username, username));
    return found[0];
}
export async function insertUser(values) {
    const in_user = await db
        .insert(user)
        .values(values)
        .returning({ id: user.id });
    return in_user[0].id;
}
export async function updateUser(id, values) {
    const found = await findUserById(id);
    if (!found) {
        return undefined;
    }
    const result = await db
        .update(user)
        .set(values)
        .where(eq(user.id, id))
        .returning();
    return result[0];
}
export async function deleteUser(id) {
    const found = await findUserById(id);
    if (!found) {
        return undefined;
    }
    return await db.transaction(async (tx) => {
        await tx.delete(vote).where(eq(vote.userid, id));
        const result = await tx.delete(user).where(eq(user.id, id)).returning();
        return result[0];
    });
}
export async function findUserByEmail(email) {
    const result = await db.select().from(user).where(eq(user.email, email));
    return result[0];
}
//# sourceMappingURL=users.js.map