/*
 * Refresh token store, kept in Redis.
 *
 * With two or more backend replicas, a token issued by one replica must be
 * found by any other, so the records cannot live in a replica's memory.
 * Each record is a Redis hash under refresh:<tokenId>, and the set
 * refresh-family:<familyId> lists the token ids of one login session.
 * Both expire together with the refresh token.
 */
import { randomBytes } from 'node:crypto';
import type { RedisClient } from '../../lib/redis.js';

export type RefreshTokenRecord = {
  tokenId: string;
  sub: string;
  id: number;
  role: string;
  familyId: string;
  revoked: boolean;
  expiresAt: number;
};

const recordKey = (tokenId: string) => `refresh:${tokenId}`;
const familyKey = (familyId: string) => `refresh-family:${familyId}`;

function randomId(size = 16): string {
  return randomBytes(size).toString('hex');
}

/*
 * Register a refresh token
 */
export async function registerRefreshTokenRecord(
  redis: RedisClient,
  sub: string,
  id: number,
  role: string,
  ttlSeconds: number,
  familyId?: string,
): Promise<RefreshTokenRecord> {
  const tokenId = randomId();
  const record: RefreshTokenRecord = {
    tokenId,
    sub,
    id,
    role,
    familyId: familyId ?? tokenId,
    revoked: false,
    expiresAt: Math.floor(Date.now() / 1000) + ttlSeconds,
  };
  // a hash stores strings; the revoked field is added only on revocation
  await redis
    .multi()
    .hSet(recordKey(tokenId), {
      sub,
      id,
      role,
      familyId: record.familyId,
      expiresAt: record.expiresAt,
    })
    .expire(recordKey(tokenId), ttlSeconds)
    .sAdd(familyKey(record.familyId), tokenId)
    .expire(familyKey(record.familyId), ttlSeconds)
    .exec();
  return record;
}

/*
 * Look up a refresh token record by token id
 */
export async function lookupRefreshTokenRecord(
  redis: RedisClient,
  tokenId: string,
): Promise<RefreshTokenRecord | undefined> {
  const fields = await redis.hGetAll(recordKey(tokenId));
  if (!fields.sub) return undefined;
  return {
    tokenId,
    sub: fields.sub,
    id: Number(fields.id),
    role: fields.role,
    familyId: fields.familyId,
    revoked: fields.revoked !== undefined,
    expiresAt: Number(fields.expiresAt),
  };
}

/*
 * Mark a refresh token as revoked (for instance, after it was used).
 * Returns false if it was already revoked. HSETNX sets the field only if it
 * does not exist, so of two concurrent refreshes with the same token, which
 * may reach different replicas, only one succeeds.
 */
export async function revokeRefreshTokenRecord(
  redis: RedisClient,
  tokenId: string,
): Promise<boolean> {
  return (await redis.hSetNX(recordKey(tokenId), 'revoked', '1')) === 1;
}

/*
 * Revoke all refresh tokens of that family - a countermeasure
 * taken when an attempt at reusing a refresh token from that family
 * is detected.
 */
export async function revokeTokenFamilyRecords(
  redis: RedisClient,
  familyId: string,
): Promise<number> {
  const tokenIds = await redis.sMembers(familyKey(familyId));
  let count = 0;
  for (const tokenId of tokenIds) {
    // skip expired tokens, since HSETNX would recreate their key
    if (!(await redis.exists(recordKey(tokenId)))) continue;
    if (await revokeRefreshTokenRecord(redis, tokenId)) count++;
  }
  return count;
}
