import { useNavigation, useRouter } from 'expo-router';
import { useEffect } from 'react';

import { useDeckToContinue } from '@/features/decks/useDeckToContinue';

/** Where a tap on the widget leads: straight to the cards, or to the decks when nothing waits. */
export default function ContinueRoute() {
  const router = useRouter();
  const navigation = useNavigation();
  const findDeck = useDeckToContinue();
  useEffect(() => {
    let left = false;
    const leave = () => (router.canGoBack() ? router.back() : router.replace('/'));
    // Something is open already, a session or a form with text in it: return to it.
    const isBusy = (navigation.getState()?.routes ?? []).some(({ name }) => name !== '(tabs)' && name !== 'continue');
    if (isBusy) {
      leave();
      return;
    }
    findDeck().then(
      (id) => {
        if (left) return;
        if (id === undefined) leave();
        else router.replace({ pathname: '/study/[id]', params: { id } });
      },
      (error: unknown) => {
        console.warn('The next deck was not found', error);
        if (!left) leave();
      },
    );
    return () => {
      left = true;
    };
  }, [findDeck, navigation, router]);
  return null;
}
