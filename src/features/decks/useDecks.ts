import { useCallback } from 'react';

import type { PracticeKind } from '@/data/studyRepository';
import { findDeck, type DeckNode } from '@/domain/deckTree';
import type { StageCounts } from '@/domain/stages';
import { useServices } from '@/services';
import { useFocusedQuery } from '@/ui/useFocusedQuery';

export function useDecks() {
  const { decks, stats } = useServices();
  return useFocusedQuery(
    useCallback(async () => {
      const now = Date.now();
      const [tree, overview] = await Promise.all([decks.tree(now), stats.overview(now)]);
      return { tree, streak: overview.streak, averageAnswer: overview.averageAnswer };
    }, [decks, stats]),
  );
}

export function useDeck(id: number) {
  const { decks, study, courses } = useServices();
  return useFocusedQuery(
    useCallback(async (): Promise<{ deck: DeckNode; isRoot: boolean; practice: Record<PracticeKind, number>; stages: StageCounts | null } | null> => {
      const now = Date.now();
      const tree = await decks.tree(now);
      const deck = findDeck(tree, id);
      if (!deck) return null;
      const [flagged, difficult, stages] = await Promise.all([
        study.practice(deck.scopeIds, 'flagged', now),
        study.practice(deck.scopeIds, 'difficult', now),
        deck.course ? courses.stages(deck.scopeIds) : null,
      ]);
      return { deck, isRoot: tree.includes(deck), practice: { flagged: flagged.length, difficult: difficult.length }, stages };
    }, [decks, study, courses, id]),
  );
}
