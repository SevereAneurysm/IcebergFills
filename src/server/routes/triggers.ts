// Reddit events. Registered in devvit.json under "triggers".
// These keep the stored chart in step with Reddit: when people edit or
// delete comments, or mods remove things, the chart follows.

import { Hono } from 'hono';
import type {
  OnCommentDeleteRequest,
  OnCommentUpdateRequest,
  OnModActionRequest,
  OnPostDeleteRequest,
  TriggerResponse,
} from '@devvit/web/shared';
import { createHubPost } from '../core/post';
import {
  handleLayerPostGone,
  removeComment,
  updateCommentText,
} from '../core/icebergs';

export const triggers = new Hono();

const ok = { status: 'success' };

triggers.post('/on-app-install', async (c) => {
  try {
    await createHubPost();
  } catch (error) {
    console.error(`Error creating welcome post on install: ${error}`);
  }
  return c.json<TriggerResponse>(ok, 200);
});

triggers.post('/on-comment-delete', async (c) => {
  try {
    const input = await c.req.json<OnCommentDeleteRequest>();
    if (input.postId && input.commentId) {
      await removeComment(input.postId, input.commentId);
    }
  } catch (error) {
    console.error('Comment delete trigger failed', error);
  }
  return c.json<TriggerResponse>(ok, 200);
});

triggers.post('/on-comment-update', async (c) => {
  try {
    const input = await c.req.json<OnCommentUpdateRequest>();
    const comment = input.comment;
    if (comment?.postId && comment.id) {
      await updateCommentText(comment.postId, comment.id, comment.body);
    }
  } catch (error) {
    console.error('Comment update trigger failed', error);
  }
  return c.json<TriggerResponse>(ok, 200);
});

triggers.post('/on-post-delete', async (c) => {
  try {
    const input = await c.req.json<OnPostDeleteRequest>();
    if (input.postId) await handleLayerPostGone(input.postId);
  } catch (error) {
    console.error('Post delete trigger failed', error);
  }
  return c.json<TriggerResponse>(ok, 200);
});

/** Mod removals count the same as deletions. */
triggers.post('/on-mod-action', async (c) => {
  try {
    const input = await c.req.json<OnModActionRequest>();
    const action = input.action ?? '';
    const comment = input.targetComment;
    const post = input.targetPost;
    if ((action === 'removecomment' || action === 'spamcomment') && comment) {
      await removeComment(comment.postId, comment.id);
    }
    if ((action === 'removelink' || action === 'spamlink') && post?.id) {
      await handleLayerPostGone(post.id);
    }
  } catch (error) {
    console.error('Mod action trigger failed', error);
  }
  return c.json<TriggerResponse>(ok, 200);
});
