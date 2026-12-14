// Items in the "..." menus. Registered in devvit.json under "menu".

import { Hono } from 'hono';
import type { UiResponse } from '@devvit/web/shared';
import { createHubPost } from '../core/post';

export const menu = new Hono();

/** "Create an iceberg": opens the creator screen from any post or the subreddit menu. */
menu.post('/create-iceberg', async (c) => {
  return c.json<UiResponse>(
    {
      showWebView: { entrypointName: 'create', presentation: 'fullscreen' },
    },
    200
  );
});

/** Mods: post a fresh welcome screen (e.g. to pin at the top of the sub). */
menu.post('/post-welcome', async (c) => {
  try {
    const post = await createHubPost();
    return c.json<UiResponse>({ navigateTo: post.url }, 200);
  } catch (error) {
    console.error(`Error creating welcome post: ${error}`);
    return c.json<UiResponse>({ showToast: 'Failed to create post' }, 400);
  }
});
