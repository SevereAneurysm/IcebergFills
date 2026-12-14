// Endpoints the web view calls with fetch('/api/...').

import { Hono } from 'hono';
import type { Context as HonoContext } from 'hono';
import { context, reddit } from '@devvit/web/server';
import { isT1 } from '@devvit/web/shared';
import type {
  CandidatesResponse,
  CommentDetail,
  CreateResponse,
  ErrorResponse,
  IcebergActionResponse,
  MeResponse,
  StateResponse,
} from '../../shared/api';
import { toPlainText, validateCreateRequest } from '../../shared/iceberg';
import { getCandidates } from '../core/comments';
import {
  advanceIceberg,
  createIceberg,
  extendIceberg,
  getLeading,
  listRecentIcebergs,
  setAnswer,
} from '../core/icebergs';
import { getIceberg, getPostRef } from '../core/store';
import {
  canEditIceberg,
  getCreatePermission,
  getUsername,
  startCooldown,
} from '../core/users';

export const api = new Hono();

const fail = (c: HonoContext, error: string, status: 400 | 403 | 404 | 500) =>
  c.json<ErrorResponse>({ error }, status);

const messageOf = (error: unknown): string =>
  error instanceof Error ? error.message : 'Something went wrong.';

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

const readBody = async (c: HonoContext): Promise<Record<string, unknown>> => {
  try {
    const body: unknown = await c.req.json();
    return isRecord(body) ? body : {};
  } catch {
    return {};
  }
};

/** Load an iceberg and make sure the current user may edit it. */
const loadEditable = async (icebergId: unknown) => {
  if (typeof icebergId !== 'string') return { error: 'Missing iceberg.' };
  const iceberg = await getIceberg(icebergId);
  if (!iceberg) return { error: 'Iceberg not found.' };
  const username = await getUsername();
  if (!(await canEditIceberg(username, iceberg))) {
    return { error: 'Only the creator or a moderator can do that.' };
  }
  return { iceberg };
};

/** Everything a post needs to draw itself. */
api.get('/state', async (c) => {
  try {
    const username = await getUsername();
    const ref = context.postId ? await getPostRef(context.postId) : null;

    if (!ref || ref.kind === 'hub') {
      return c.json<StateResponse>({
        kind: 'hub',
        username,
        subredditName: context.subredditName,
        icebergs: await listRecentIcebergs(4),
      });
    }

    const iceberg = await getIceberg(ref.icebergId);
    if (!iceberg) return c.json<StateResponse>({ kind: 'missing', username });

    const [canEdit, leading] = await Promise.all([
      canEditIceberg(username, iceberg),
      getLeading(iceberg),
    ]);

    return c.json<StateResponse>({
      kind: 'iceberg',
      username,
      canEdit,
      iceberg,
      leading,
      focus: ref.kind === 'layer' ? ref.layer : null,
    });
  } catch (error) {
    console.error('State failed', error);
    return fail(c, 'Could not load this post.', 500);
  }
});

/** Can the current user start an iceberg? */
api.get('/me', async (c) => {
  try {
    return c.json<MeResponse>(await getCreatePermission());
  } catch (error) {
    console.error('Me failed', error);
    return fail(c, 'Could not check your account.', 500);
  }
});

api.post('/create', async (c) => {
  const permission = await getCreatePermission();
  if (!permission.canCreate || !permission.username) {
    return fail(c, permission.reason ?? 'You cannot create an iceberg.', 403);
  }

  const parsed = validateCreateRequest(await c.req.json().catch(() => null));
  if (!parsed.ok) return fail(c, parsed.error, 400);

  try {
    const iceberg = await createIceberg(
      parsed.value,
      permission.username,
      context.subredditName
    );
    await startCooldown(permission.username);
    const firstLayer = iceberg.layers[0];
    if (!firstLayer?.postId || !firstLayer.postUrl) {
      return fail(c, 'The first post could not be made.', 500);
    }
    return c.json<CreateResponse>({
      postId: firstLayer.postId,
      url: firstLayer.postUrl,
    });
  } catch (error) {
    console.error('Create failed', error);
    return fail(c, 'Reddit did not accept the post. Try again shortly.', 500);
  }
});

/** Live details for the answer popup (author, current score, full text). */
api.get('/comment/:id', async (c) => {
  const id = c.req.param('id');
  if (!isT1(id)) return fail(c, 'Not a comment.', 400);
  try {
    const comment = await reddit.getCommentById(id);
    const body = comment.body.trim();
    const gone =
      comment.removed || body === '[deleted]' || body === '[removed]';
    return c.json<CommentDetail>({
      exists: !gone,
      author:
        gone || comment.authorName === '[deleted]' ? null : comment.authorName,
      score: comment.score,
      text: gone ? null : toPlainText(body),
      url: comment.url,
    });
  } catch {
    return c.json<CommentDetail>({
      exists: false,
      author: null,
      score: null,
      text: null,
      url: null,
    });
  }
});

/** Comments the creator can pick from for one layer. */
api.get('/candidates', async (c) => {
  const editable = await loadEditable(c.req.query('icebergId'));
  if (!editable.iceberg) return fail(c, editable.error, 403);
  const layer = editable.iceberg.layers[Number(c.req.query('layer'))];
  if (!layer?.postId) return fail(c, 'That layer has no post yet.', 400);
  try {
    const candidates = await getCandidates(layer.postId);
    return c.json<CandidatesResponse>({ candidates });
  } catch (error) {
    console.error('Candidates failed', error);
    return fail(c, 'Could not load comments.', 500);
  }
});

/** Creator override: swap, fill or clear one answer. */
api.post('/answer', async (c) => {
  const body = await readBody(c);
  const editable = await loadEditable(body.icebergId);
  if (!editable.iceberg) return fail(c, editable.error, 403);
  const commentId = typeof body.commentId === 'string' ? body.commentId : null;
  try {
    const iceberg = await setAnswer(
      editable.iceberg.id,
      Number(body.layer),
      Number(body.slot),
      commentId
    );
    return c.json<IcebergActionResponse>({ iceberg });
  } catch (error) {
    return fail(c, messageOf(error), 400);
  }
});

/** Creator: lock the open layer right now and move on. */
api.post('/lock-now', async (c) => {
  const body = await readBody(c);
  const editable = await loadEditable(body.icebergId);
  if (!editable.iceberg) return fail(c, editable.error, 403);
  try {
    const iceberg = await advanceIceberg(editable.iceberg.id, { force: true });
    if (!iceberg) return fail(c, 'Iceberg not found.', 404);
    return c.json<IcebergActionResponse>({ iceberg });
  } catch (error) {
    return fail(c, messageOf(error), 400);
  }
});

/** Creator: give the open layer 12 more hours. */
api.post('/extend', async (c) => {
  const body = await readBody(c);
  const editable = await loadEditable(body.icebergId);
  if (!editable.iceberg) return fail(c, editable.error, 403);
  try {
    const iceberg = await extendIceberg(editable.iceberg.id);
    return c.json<IcebergActionResponse>({ iceberg });
  } catch (error) {
    return fail(c, messageOf(error), 400);
  }
});
