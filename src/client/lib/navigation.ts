import type { MouseEvent as ReactMouseEvent } from 'react';
import {
  navigateTo,
  requestExpandedMode,
  showLoginPrompt,
} from '@devvit/web/client';

/** Open the "create an iceberg" screen, or ask logged-out users to log in. */
export const openCreator = (
  event: ReactMouseEvent,
  username: string | null
): void => {
  if (!username) {
    showLoginPrompt();
    return;
  }
  requestExpandedMode(event.nativeEvent, 'create');
};

/** Open this post's full-screen chart view. */
export const openFullChart = (event: ReactMouseEvent): void => {
  requestExpandedMode(event.nativeEvent, 'chart');
};

export const openUrl = (url: string | null): void => {
  if (url) navigateTo(url);
};
