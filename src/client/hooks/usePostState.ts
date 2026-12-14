import { useCallback, useEffect, useState } from 'react';
import type { Iceberg, StateResponse } from '../../shared/api';
import { fetchState } from '../lib/api';

type PostState =
  | { status: 'loading' }
  | { status: 'error'; message: string }
  | { status: 'ready'; data: StateResponse };

const REFRESH_MS = 60_000;

/**
 * Loads what this post should show, and refreshes it every minute and
 * whenever the view regains focus (e.g. after closing the full view).
 */
export const usePostState = () => {
  const [state, setState] = useState<PostState>({ status: 'loading' });

  const reload = useCallback(async () => {
    try {
      const data = await fetchState();
      setState({ status: 'ready', data });
    } catch (error) {
      setState((previous) =>
        previous.status === 'ready'
          ? previous
          : {
              status: 'error',
              message:
                error instanceof Error ? error.message : 'Could not load.',
            }
      );
    }
  }, []);

  useEffect(() => {
    void reload();
    const timer = window.setInterval(() => {
      if (document.visibilityState === 'visible') void reload();
    }, REFRESH_MS);
    const onFocus = () => void reload();
    window.addEventListener('focus', onFocus);
    return () => {
      window.clearInterval(timer);
      window.removeEventListener('focus', onFocus);
    };
  }, [reload]);

  /** Swap in a fresh iceberg returned by an action, without a full reload. */
  const replaceIceberg = useCallback((iceberg: Iceberg) => {
    setState((previous) =>
      previous.status === 'ready' && previous.data.kind === 'iceberg'
        ? { status: 'ready', data: { ...previous.data, iceberg } }
        : previous
    );
  }, []);

  return { state, reload, replaceIceberg };
};
