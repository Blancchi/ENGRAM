import { useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from 'react';

import {
  ApiError,
  errorMessage,
  getApiSettings,
  listEntries,
  subscribeApiSettings,
  type ApiErrorKind,
  type DiaryEntry,
} from '@/services/api';

/** Current in-memory API settings; re-renders when they change. */
export function useApiSettings() {
  return useSyncExternalStore(subscribeApiSettings, getApiSettings, getApiSettings);
}

export type RequestState<T> =
  | { status: 'idle' | 'loading'; data?: T; error?: undefined }
  | { status: 'success'; data: T; error?: undefined }
  | { status: 'error'; data?: T; error: string; errorKind: ApiErrorKind };

/**
 * Loading / success / error state for an API call.
 * Call `run` to start (or restart) it, e.g. from useFocusEffect or a button.
 * Only the latest call updates the state, and nothing updates after unmount.
 */
export function useApiRequest<T>(request: () => Promise<T>) {
  const [state, setState] = useState<RequestState<T>>({ status: 'idle' });
  const requestRef = useRef(request);
  const callId = useRef(0);
  const mounted = useRef(true);

  // Keep the latest request function without writing refs during render.
  useEffect(() => {
    requestRef.current = request;
  });

  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);

  const run = useCallback(async () => {
    const id = ++callId.current;
    const isCurrent = () => mounted.current && id === callId.current;
    setState((prev) => ({ status: 'loading', data: prev.data }));
    try {
      const data = await requestRef.current();
      if (isCurrent()) setState({ status: 'success', data });
      return data;
    } catch (error) {
      if (isCurrent()) {
        setState({
          status: 'error',
          error: errorMessage(error),
          errorKind: error instanceof ApiError ? error.kind : 'unknown',
        });
      }
      return undefined;
    }
  }, []);

  return { state, run };
}

/**
 * The newest `count` diary entries (newest first), reloaded whenever the screen is focused.
 * Used by the Home and Diary tabs; the Timeline loads the full list itself.
 */
export function useLatestEntries(count: number) {
  const { state, run } = useApiRequest(listEntries);
  useFocusEffect(
    useCallback(() => {
      void run();
    }, [run]),
  );
  const latest: DiaryEntry[] = state.data ? [...state.data].reverse().slice(0, count) : [];
  return { state, latest };
}
