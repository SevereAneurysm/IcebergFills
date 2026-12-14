// Timed jobs. Registered in devvit.json under "scheduler".

import { Hono } from 'hono';
import { advanceIceberg } from '../core/icebergs';
import { getDueIds } from '../core/store';

export const scheduler = new Hono();

/**
 * Runs every minute. Any iceberg whose open layer has run out of time gets
 * its top comments locked in and its next layer posted.
 */
scheduler.post('/advance', async (c) => {
  const dueIds = await getDueIds(Date.now(), 10);
  for (const id of dueIds) {
    try {
      await advanceIceberg(id);
    } catch (error) {
      console.error(`Scheduled advance failed for ${id}`, error);
    }
  }
  return c.json({ status: 'ok', processed: dueIds.length }, 200);
});
