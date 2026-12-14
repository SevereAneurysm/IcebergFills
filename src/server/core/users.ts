// Who is asking, and what are they allowed to do?

import { context, reddit, settings } from '@devvit/web/server';
import type { Iceberg, MeResponse } from '../../shared/api';
import {
  cacheModerator,
  getCachedModerator,
  getCooldownUntil,
  setCooldown,
} from './store';

/** Minutes a user waits between starting icebergs (mods are exempt). */
const COOLDOWN_MINUTES = 30;

export const getUsername = async (): Promise<string | null> => {
  if (context.username) return context.username;
  const username = await reddit.getCurrentUsername();
  return username ?? null;
};

export const isModerator = async (username: string): Promise<boolean> => {
  const cached = await getCachedModerator(username);
  if (cached !== null) return cached;

  let isMod = false;
  try {
    const user = await reddit.getCurrentUser();
    if (user && user.username.toLowerCase() === username.toLowerCase()) {
      const permissions = await user.getModPermissionsForSubreddit(
        context.subredditName
      );
      isMod = permissions.length > 0;
    }
  } catch (error) {
    console.error('Moderator check failed', error);
  }
  await cacheModerator(username, isMod);
  return isMod;
};

/** The creator and subreddit mods can edit an iceberg. */
export const canEditIceberg = async (
  username: string | null,
  iceberg: Iceberg
): Promise<boolean> => {
  if (!username) return false;
  if (username.toLowerCase() === iceberg.creator.toLowerCase()) return true;
  return isModerator(username);
};

const modsOnly = async (): Promise<boolean> => {
  try {
    const value = await settings.get<boolean>('modsOnlyCreate');
    return value === true;
  } catch {
    return false;
  }
};

export const getCreatePermission = async (): Promise<MeResponse> => {
  const username = await getUsername();
  if (!username) {
    return {
      username: null,
      canCreate: false,
      reason: 'Log in to start an iceberg.',
    };
  }

  const isMod = await isModerator(username);
  if (!isMod && (await modsOnly())) {
    return {
      username,
      canCreate: false,
      reason: 'Only moderators can start icebergs in this community.',
    };
  }

  if (!isMod) {
    const until = await getCooldownUntil(username);
    const minutesLeft = Math.ceil((until - Date.now()) / 60000);
    if (minutesLeft > 0) {
      return {
        username,
        canCreate: false,
        reason: `You can start another iceberg in ${minutesLeft} minute${minutesLeft === 1 ? '' : 's'}.`,
      };
    }
  }

  return { username, canCreate: true, reason: null };
};

export const startCooldown = async (username: string): Promise<void> => {
  if (await isModerator(username)) return;
  await setCooldown(username, Date.now() + COOLDOWN_MINUTES * 60 * 1000);
};
