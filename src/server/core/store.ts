// All Redis access lives here, so the key layout is in one place.

import { redis } from '@devvit/web/server';
import type { Candidate, Iceberg, PostRef } from '../../shared/api';

const KEYS = {
  iceberg: (id: string) => `iceberg:${id}`,
  /** Hash: postId -> PostRef JSON. Tells us what each app post is. */
  posts: 'posts',
  /** Sorted set: icebergId -> time its next step is due (ms). */
  due: 'icebergs:due',
  /** Sorted set: icebergId -> created time (ms). Used for the welcome screen. */
  recent: 'icebergs:recent',
  lock: (id: string) => `lock:${id}`,
  candidates: (postId: string) => `candidates:${postId}`,
  cooldown: (username: string) => `cooldown:${username.toLowerCase()}`,
  moderator: (username: string) => `mod:${username.toLowerCase()}`,
};

const sleep = (ms: number) =>
  new Promise<void>((resolve) => setTimeout(resolve, ms));

// ---------- Icebergs ----------

export const getIceberg = async (id: string): Promise<Iceberg | null> => {
  const raw = await redis.get(KEYS.iceberg(id));
  if (!raw) return null;
  const iceberg: Iceberg = JSON.parse(raw);
  return iceberg;
};

export const getIcebergs = async (ids: string[]): Promise<Iceberg[]> => {
  if (ids.length === 0) return [];
  const raws = await redis.mGet(ids.map(KEYS.iceberg));
  const icebergs: Iceberg[] = [];
  for (const raw of raws) {
    if (raw) {
      const iceberg: Iceberg = JSON.parse(raw);
      icebergs.push(iceberg);
    }
  }
  return icebergs;
};

export const saveIceberg = async (iceberg: Iceberg): Promise<void> => {
  await redis.set(KEYS.iceberg(iceberg.id), JSON.stringify(iceberg));
};

export const addToRecent = async (iceberg: Iceberg): Promise<void> => {
  await redis.zAdd(KEYS.recent, {
    member: iceberg.id,
    score: iceberg.createdAt,
  });
};

export const getRecentIds = async (count: number): Promise<string[]> => {
  const rows = await redis.zRange(KEYS.recent, 0, count - 1, {
    by: 'rank',
    reverse: true,
  });
  return rows.map((row) => row.member);
};

// ---------- Scheduling ----------

export const setDue = async (id: string, at: number): Promise<void> => {
  await redis.zAdd(KEYS.due, { member: id, score: at });
};

export const clearDue = async (id: string): Promise<void> => {
  await redis.zRem(KEYS.due, [id]);
};

export const getDueIds = async (
  now: number,
  max: number
): Promise<string[]> => {
  const rows = await redis.zRange(KEYS.due, 0, now, {
    by: 'score',
    limit: { offset: 0, count: max },
  });
  return rows.map((row) => row.member);
};

// ---------- Post lookup ----------

export const setPostRef = async (
  postId: string,
  ref: PostRef
): Promise<void> => {
  await redis.hSet(KEYS.posts, { [postId]: JSON.stringify(ref) });
};

export const getPostRef = async (postId: string): Promise<PostRef | null> => {
  const raw = await redis.hGet(KEYS.posts, postId);
  if (!raw) return null;
  const ref: PostRef = JSON.parse(raw);
  return ref;
};

// ---------- Comment cache ----------

export const getCachedCandidates = async (
  postId: string
): Promise<Candidate[] | null> => {
  const raw = await redis.get(KEYS.candidates(postId));
  if (!raw) return null;
  const candidates: Candidate[] = JSON.parse(raw);
  return candidates;
};

export const cacheCandidates = async (
  postId: string,
  candidates: Candidate[],
  seconds: number
): Promise<void> => {
  await redis.set(KEYS.candidates(postId), JSON.stringify(candidates), {
    expiration: new Date(Date.now() + seconds * 1000),
  });
};

export const clearCachedCandidates = async (postId: string): Promise<void> => {
  await redis.del(KEYS.candidates(postId));
};

// ---------- Users ----------

export const getCooldownUntil = async (username: string): Promise<number> => {
  const raw = await redis.get(KEYS.cooldown(username));
  return raw ? Number(raw) : 0;
};

export const setCooldown = async (
  username: string,
  until: number
): Promise<void> => {
  await redis.set(KEYS.cooldown(username), String(until), {
    expiration: new Date(until),
  });
};

export const getCachedModerator = async (
  username: string
): Promise<boolean | null> => {
  const raw = await redis.get(KEYS.moderator(username));
  if (raw === '1') return true;
  if (raw === '0') return false;
  return null;
};

export const cacheModerator = async (
  username: string,
  isMod: boolean
): Promise<void> => {
  await redis.set(KEYS.moderator(username), isMod ? '1' : '0', {
    expiration: new Date(Date.now() + 15 * 60 * 1000),
  });
};

// ---------- Locking ----------

/**
 * Run `fn` while holding a per-iceberg lock, so the timer, triggers and
 * creator edits never overwrite each other's changes.
 */
export const withIcebergLock = async <T>(
  id: string,
  fn: () => Promise<T>
): Promise<T> => {
  const key = KEYS.lock(id);
  for (let attempt = 0; attempt < 25; attempt++) {
    const holders = await redis.incrBy(key, 1);
    if (holders === 1) {
      await redis.expire(key, 30);
      try {
        return await fn();
      } finally {
        await redis.del(key);
      }
    }
    // A lock that never got its expiry (its holder crashed) gets cleared.
    if (holders > 75) await redis.del(key);
    await sleep(200);
  }
  throw new Error('This iceberg is busy. Try again in a moment.');
};
