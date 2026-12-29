import { useFocusEffect } from 'expo-router';
import { useCallback, useRef, useState } from 'react';

interface Query<T> {
  data: T | undefined;
  error: unknown;
  reload: () => Promise<void>;
}

/** Of the screens in front now. */
const active = new Set<() => Promise<void>>();

/** Shows what changed without the user: a sync brought news. */
export const refreshQueries = () => active.forEach((reload) => void reload());

/**
 * Loads on every focus, so a screen is right after a modal or a deeper screen changed something.
 * Only the newest request may set the result. Pass a `load` wrapped in useCallback.
 */
export function useFocusedQuery<T>(load: () => Promise<T>): Query<T> {
  const [state, setState] = useState<{ data?: T; error?: unknown }>({});
  const latest = useRef(0);

  const reload = useCallback(async () => {
    const request = ++latest.current;
    try {
      const data = await load();
      if (request === latest.current) setState({ data });
    } catch (error) {
      if (request === latest.current) setState((old) => ({ ...old, error }));
    }
  }, [load]);

  useFocusEffect(
    useCallback(() => {
      void reload();
      active.add(reload);
      return () => {
        active.delete(reload);
        latest.current++;
      };
    }, [reload]),
  );

  return { data: state.data, error: state.error, reload };
}
