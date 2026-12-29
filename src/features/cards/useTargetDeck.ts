import { useCallback, useState } from 'react';

import type { DeckNode } from '@/domain/deckTree';
import { useServices } from '@/services';
import { useFocusedQuery } from '@/ui/useFocusedQuery';

/** Where shared words go when you have no deck of your own yet. */
const DEFAULT_DECK = 'My Words';

/** The deck for a new card: the one the form was opened from, or one the user picks. */
export function useTargetDeck(fixed: number | undefined) {
  const { decks } = useServices();
  const [chosen, setChosen] = useState<string>();
  const { data } = useFocusedQuery(
    useCallback(async () => (fixed === undefined ? (await decks.tree(Date.now())).filter((deck) => !deck.course) : []), [decks, fixed]),
  );
  const names = [...new Set([DEFAULT_DECK, ...(data ?? []).map((deck) => deck.name)])];
  const name = chosen ?? DEFAULT_DECK;
  return {
    names,
    name,
    choose: setChosen,
    /** Creates the default deck on first use. */
    resolve: async (): Promise<number> =>
      fixed ?? data?.find((deck: DeckNode) => deck.name === name)?.id ?? (await decks.ensure(name)),
  };
}
