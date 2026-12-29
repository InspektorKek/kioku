import { useCallback, useRef, useState } from 'react';
import { Alert } from 'react-native';

/**
 * Runs one action at a time: taps that arrive while it runs are ignored. A failure is shown,
 * never lost.
 */
export function useSingleFlight(errorTitle: string) {
  const running = useRef(false);
  const [busy, setBusy] = useState(false);
  const run = useCallback(
    async (action: () => Promise<void>) => {
      if (running.current) return;
      running.current = true;
      setBusy(true);
      try {
        await action();
      } catch (error) {
        Alert.alert(errorTitle, messageOf(error));
      } finally {
        running.current = false;
        setBusy(false);
      }
    },
    [errorTitle],
  );
  return { run, busy };
}

export function messageOf(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}
