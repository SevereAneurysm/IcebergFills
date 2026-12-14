// The iceberg lifecycle: create -> open layer -> lock in top comments ->
// open next layer -> ... -> post the finished chart.

import { reddit } from '@devvit/web/server';
import { isT1 } from '@devvit/web/shared';
import type {
  Answer,
  Candidate,
  CreateRequest,
  Iceberg,
  IcebergSummary,
} from '../../shared/api';
import { LIMITS, normalizeAnswer, toPlainText } from '../../shared/iceberg';
import { getCandidates, pickWinners } from './comments';
import { createFinalPost, createLayerPost } from './post';
import {
  addToRecent,
  clearCachedCandidates,
  clearDue,
  getIceberg,
  getIcebergs,
  getPostRef,
  getRecentIds,
  saveIceberg,
  setDue,
  withIcebergLock,
} from './store';

const HOUR = 60 * 60 * 1000;
/** If posting the next layer fails, try again after this long. */
const RETRY_MS = 5 * 60 * 1000;

const newId = (): string =>
  `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`;

/** Normalised texts of every answer already in the chart (for de-duping). */
const takenTexts = (iceberg: Iceberg, exceptLayer?: number): Set<string> => {
  const taken = new Set<string>();
  iceberg.layers.forEach((layer, index) => {
    if (index === exceptLayer) return;
    for (const answer of layer.answers) taken.add(normalizeAnswer(answer.text));
  });
  return taken;
};

const toAnswer = (
  candidate: Candidate,
  chosenBy: Answer['chosenBy']
): Answer => ({
  commentId: candidate.commentId,
  text: candidate.text,
  score: candidate.score,
  createdAt: candidate.createdAt,
  chosenBy,
});

/** Make the layer's post and start its timer. */
const openLayer = async (
  iceberg: Iceberg,
  index: number,
  now: number
): Promise<void> => {
  const layer = iceberg.layers[index];
  if (!layer) return;
  const post = await createLayerPost(iceberg, index);
  layer.postId = post.id;
  layer.postUrl = post.url;
  layer.status = 'open';
  layer.opensAt = now;
  layer.closesAt = now + iceberg.hoursPerLayer * HOUR;
  iceberg.current = index;
};

/** Take the top comments into the layer and close it. */
const lockLayer = async (iceberg: Iceberg, index: number): Promise<void> => {
  const layer = iceberg.layers[index];
  if (!layer) return;
  if (layer.postId) {
    const candidates = await getCandidates(layer.postId, { fresh: true });
    const winners = pickWinners(
      candidates,
      layer.slots,
      takenTexts(iceberg, index)
    );
    layer.answers = winners.map((winner) => toAnswer(winner, 'votes'));
  }
  layer.status = 'locked';
  layer.closesAt = Math.min(layer.closesAt ?? Date.now(), Date.now());
};

const scheduleNext = async (iceberg: Iceberg, retry: boolean) => {
  if (iceberg.status !== 'running') {
    await clearDue(iceberg.id);
    return;
  }
  const layer = iceberg.layers[iceberg.current];
  const at =
    !retry && layer?.status === 'open' && layer.closesAt
      ? layer.closesAt
      : Date.now() + RETRY_MS;
  await setDue(iceberg.id, at);
};

export const createIceberg = async (
  request: CreateRequest,
  creator: string,
  subredditName: string
): Promise<Iceberg> => {
  const now = Date.now();
  const iceberg: Iceberg = {
    id: newId(),
    version: 1,
    topic: request.topic,
    creator,
    subredditName,
    createdAt: now,
    hoursPerLayer: request.hours,
    layers: request.layers.map((layer) => ({
      name: layer.name,
      slots: layer.slots,
      status: 'waiting',
      postId: null,
      postUrl: null,
      opensAt: null,
      closesAt: null,
      answers: [],
    })),
    current: 0,
    status: 'running',
    finalPostId: null,
    finalPostUrl: null,
  };

  // If this throws, nothing has been saved, so there's nothing to clean up.
  await openLayer(iceberg, 0, now);
  await saveIceberg(iceberg);
  await addToRecent(iceberg);
  await scheduleNext(iceberg, false);
  return iceberg;
};

/**
 * Move an iceberg forward if its timer is up (or `force` is set):
 * lock the open layer, then post the next layer or the finished chart.
 * Safe to call repeatedly; it only does what is due.
 */
export const advanceIceberg = async (
  id: string,
  options: { force?: boolean } = {}
): Promise<Iceberg | null> =>
  withIcebergLock(id, async () => {
    const iceberg = await getIceberg(id);
    if (!iceberg) {
      await clearDue(id);
      return null;
    }
    if (iceberg.status !== 'running') {
      await clearDue(id);
      return iceberg;
    }

    const now = Date.now();
    let retry = false;
    try {
      const open = iceberg.layers[iceberg.current];
      if (
        open?.status === 'open' &&
        (options.force || (open.closesAt ?? 0) <= now)
      ) {
        await lockLayer(iceberg, iceberg.current);
        iceberg.current += 1;
      }

      const next = iceberg.layers[iceberg.current];
      if (next?.status === 'waiting') {
        await openLayer(iceberg, iceberg.current, now);
      } else if (!next && !iceberg.finalPostId) {
        const post = await createFinalPost(iceberg);
        iceberg.finalPostId = post.id;
        iceberg.finalPostUrl = post.url;
        iceberg.status = 'complete';
      } else if (!next) {
        iceberg.status = 'complete';
      }
    } catch (error) {
      console.error(`Advancing iceberg ${id} failed; will retry`, error);
      retry = true;
    }

    await saveIceberg(iceberg);
    await scheduleNext(iceberg, retry);
    return iceberg;
  });

/** Give the open layer more time. */
export const extendIceberg = async (id: string): Promise<Iceberg> =>
  withIcebergLock(id, async () => {
    const iceberg = await getIceberg(id);
    if (!iceberg) throw new Error('Iceberg not found.');
    const layer = iceberg.layers[iceberg.current];
    if (iceberg.status !== 'running' || layer?.status !== 'open') {
      throw new Error('There is no open layer to extend.');
    }
    const max = Date.now() + LIMITS.maxExtendHours * HOUR;
    const base = layer.closesAt ?? Date.now();
    layer.closesAt = Math.min(base + LIMITS.extendStepHours * HOUR, max);
    await saveIceberg(iceberg);
    await scheduleNext(iceberg, false);
    return iceberg;
  });

/**
 * Creator/mod override: put a specific comment into a locked layer, or clear
 * a slot. The comment must be a real top-level comment on that layer's post.
 */
export const setAnswer = async (
  id: string,
  layerIndex: number,
  slot: number,
  commentId: string | null
): Promise<Iceberg> =>
  withIcebergLock(id, async () => {
    const iceberg = await getIceberg(id);
    if (!iceberg) throw new Error('Iceberg not found.');
    const layer = iceberg.layers[layerIndex];
    if (!layer) throw new Error('That layer does not exist.');
    if (layer.status !== 'locked') {
      throw new Error('You can change answers once the layer has locked in.');
    }
    if (!Number.isInteger(slot) || slot < 0 || slot >= layer.slots) {
      throw new Error('That slot does not exist.');
    }

    if (commentId === null) {
      layer.answers.splice(slot, 1);
      await saveIceberg(iceberg);
      return iceberg;
    }

    if (!isT1(commentId)) throw new Error('That is not a comment.');
    const usedElsewhere = iceberg.layers.some((other, index) =>
      other.answers.some(
        (answer, answerIndex) =>
          answer.commentId === commentId &&
          !(index === layerIndex && answerIndex === slot)
      )
    );
    if (usedElsewhere) throw new Error('That comment is already on the chart.');

    const comment = await reddit.getCommentById(commentId);
    if (
      !layer.postId ||
      comment.postId !== layer.postId ||
      comment.parentId !== layer.postId
    ) {
      throw new Error(
        "Only top-level comments on this layer's post can be used."
      );
    }
    const body = comment.body.trim();
    if (comment.removed || body === '[deleted]' || body === '[removed]') {
      throw new Error('That comment has been removed.');
    }

    const answer = toAnswer(
      {
        commentId: comment.id,
        text: toPlainText(body).slice(0, 1500),
        score: comment.score,
        createdAt: comment.createdAt.getTime(),
      },
      'creator'
    );
    if (slot < layer.answers.length) layer.answers[slot] = answer;
    else layer.answers.push(answer);

    await saveIceberg(iceberg);
    return iceberg;
  });

// ---------- Keeping stored copies in sync with Reddit ----------

/** A comment was deleted or removed: take it off every chart. */
export const removeComment = async (
  postId: string,
  commentId: string
): Promise<void> => {
  await clearCachedCandidates(postId);
  const ref = await getPostRef(postId);
  if (!ref || ref.kind === 'hub') return;
  await withIcebergLock(ref.icebergId, async () => {
    const iceberg = await getIceberg(ref.icebergId);
    if (!iceberg) return;
    let changed = false;
    for (const layer of iceberg.layers) {
      const before = layer.answers.length;
      layer.answers = layer.answers.filter(
        (answer) => answer.commentId !== commentId
      );
      if (layer.answers.length !== before) changed = true;
    }
    if (changed) await saveIceberg(iceberg);
  });
};

/** A comment was edited: keep our copy of the text current. */
export const updateCommentText = async (
  postId: string,
  commentId: string,
  body: string
): Promise<void> => {
  await clearCachedCandidates(postId);
  const ref = await getPostRef(postId);
  if (!ref || ref.kind === 'hub') return;
  const text = toPlainText(body).slice(0, 1500);
  await withIcebergLock(ref.icebergId, async () => {
    const iceberg = await getIceberg(ref.icebergId);
    if (!iceberg) return;
    let changed = false;
    for (const layer of iceberg.layers) {
      for (const answer of layer.answers) {
        if (answer.commentId === commentId && text) {
          answer.text = text;
          changed = true;
        }
      }
    }
    if (changed) await saveIceberg(iceberg);
  });
};

/**
 * A layer post was deleted or removed by a mod. Its answers go too.
 * If it was the layer being filled, the iceberg stops.
 */
export const handleLayerPostGone = async (postId: string): Promise<void> => {
  await clearCachedCandidates(postId);
  const ref = await getPostRef(postId);
  if (!ref || ref.kind !== 'layer') return;
  await withIcebergLock(ref.icebergId, async () => {
    const iceberg = await getIceberg(ref.icebergId);
    if (!iceberg) return;
    const layer = iceberg.layers[ref.layer];
    if (!layer) return;
    layer.answers = [];
    if (iceberg.status === 'running' && iceberg.current === ref.layer) {
      iceberg.status = 'ended';
      await clearDue(iceberg.id);
    }
    await saveIceberg(iceberg);
  });
};

// ---------- Reading ----------

export const summarize = (iceberg: Iceberg): IcebergSummary => {
  const layer = iceberg.layers[iceberg.current];
  const url =
    iceberg.status === 'complete'
      ? iceberg.finalPostUrl
      : (layer?.postUrl ??
        iceberg.layers.findLast((l) => l.postUrl)?.postUrl ??
        null);
  return {
    id: iceberg.id,
    topic: iceberg.topic,
    status: iceberg.status,
    layerCount: iceberg.layers.length,
    current: iceberg.current,
    currentLayerName: layer?.name ?? null,
    closesAt: layer?.status === 'open' ? layer.closesAt : null,
    url,
  };
};

/** Recent icebergs for the welcome screen: filling now first, then finished. */
export const listRecentIcebergs = async (
  count: number
): Promise<IcebergSummary[]> => {
  const icebergs = await getIcebergs(await getRecentIds(30));
  const running = icebergs.filter((iceberg) => iceberg.status === 'running');
  const complete = icebergs.filter((iceberg) => iceberg.status === 'complete');
  return [...running, ...complete].slice(0, count).map(summarize);
};

/** The comments currently winning the open layer, for the live preview. */
export const getLeading = async (iceberg: Iceberg): Promise<Candidate[]> => {
  if (iceberg.status !== 'running') return [];
  const layer = iceberg.layers[iceberg.current];
  if (layer?.status !== 'open' || !layer.postId) return [];
  try {
    const candidates = await getCandidates(layer.postId);
    return pickWinners(
      candidates,
      layer.slots,
      takenTexts(iceberg, iceberg.current)
    );
  } catch (error) {
    console.error('Could not load leading comments', error);
    return [];
  }
};
