import { useCallback } from 'react';

import { deckToContinue } from '@/domain/deckTree';
import { useServices } from '@/services';

/** Finds the deck at the moment of the tap: what the widget knows may be hours old. */
export function useDeckToContinue(): () => Promise<number | undefined> {
  const { decks } = useServices();
  return useCallback(async () => {
    const [tree, lastStudied] = await Promise.all([decks.tree(Date.now()), decks.lastStudied()]);
    return deckToContinue(tree, lastStudied)?.id;
  }, [decks]);
}
