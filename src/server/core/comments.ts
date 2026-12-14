// Reading answers out of a layer post's comment section.

import { reddit } from '@devvit/web/server';
import { isT3 } from '@devvit/web/shared';
import type { Candidate } from '../../shared/api';
import { normalizeAnswer, toPlainText } from '../../shared/iceberg';
import { cacheCandidates, getCachedCandidates } from './store';

const MAX_TEXT = 1500;
const CACHE_SECONDS = 45;
const IGNORED_AUTHORS = new Set(['[deleted]', 'automoderator']);
const EMPTY_BODIES = new Set(['[deleted]', '[removed]', '']);

/**
 * The eligible top-level comments on a post, best first.
 * Cached briefly so busy posts don't hammer the Reddit API.
 */
export const getCandidates = async (
  postId: string,
  options: { fresh?: boolean } = {}
): Promise<Candidate[]> => {
  if (!isT3(postId)) return [];

  if (!options.fresh) {
    const cached = await getCachedCandidates(postId);
    if (cached) return cached;
  }

  const comments = await reddit
    .getComments({ postId, sort: 'top', depth: 1, limit: 100, pageSize: 100 })
    .all();

  const candidates: Candidate[] = [];
  for (const comment of comments) {
    if (comment.parentId !== postId) continue; // replies don't count
    if (comment.removed || comment.spam || comment.stickied) continue;
    if (comment.distinguishedBy) continue; // mod notes, not answers
    if (IGNORED_AUTHORS.has(comment.authorName.toLowerCase())) continue;
    const body = comment.body.trim();
    if (EMPTY_BODIES.has(body)) continue;
    const text = toPlainText(body).slice(0, MAX_TEXT);
    if (!text) continue;
    candidates.push({
      commentId: comment.id,
      text,
      score: comment.score,
      createdAt: comment.createdAt.getTime(),
    });
  }

  candidates.sort((a, b) => b.score - a.score || a.createdAt - b.createdAt);
  await cacheCandidates(postId, candidates, CACHE_SECONDS);
  return candidates;
};

/**
 * Pick the answers that win a layer: highest score first, no duplicates of
 * answers already in the iceberg, and at least one point (net upvotes).
 */
export const pickWinners = (
  candidates: Candidate[],
  slots: number,
  takenTexts: Set<string>
): Candidate[] => {
  const seen = new Set(takenTexts);
  const winners: Candidate[] = [];
  for (const candidate of candidates) {
    if (winners.length >= slots) break;
    if (candidate.score < 1) continue;
    const key = normalizeAnswer(candidate.text);
    if (!key || seen.has(key)) continue;
    seen.add(key);
    winners.push(candidate);
  }
  return winners;
};
