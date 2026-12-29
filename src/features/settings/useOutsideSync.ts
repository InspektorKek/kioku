import { useEffect } from 'react';
import { AppState } from 'react-native';

import { useServices } from '@/services';
import { refreshQueries } from '@/ui/useFocusedQuery';

/**
 * Reminders and the widget state a number of cards, so they are renewed at launch and each time you leave
 * the app. iCloud also when you come back: another device may have been used in between.
 */
export function useOutsideSync(): void {
  const { reminders, widget, sync } = useServices();
  useEffect(() => {
    const announce = () => {
      const now = Date.now();
      reminders.sync(now).catch((error: unknown) => console.warn('Reminders were not updated', error));
      widget.sync(now).catch((error: unknown) => console.warn('The widget was not updated', error));
    };
    const exchange = async () => {
      if (!(await sync?.run(Date.now()))) return;
      refreshQueries();
      announce();
    };
    const exchangeQuietly = () => void exchange().catch((error: unknown) => console.warn('iCloud was not synced', error));
    announce();
    exchangeQuietly();
    const subscription = AppState.addEventListener('change', (state) => {
      if (state === 'background') announce();
      if (state === 'background' || state === 'active') exchangeQuietly();
    });
    return () => subscription.remove();
  }, [reminders, widget, sync]);
}
