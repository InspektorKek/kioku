import { useCallback, useDeferredValue, useState } from 'react';

import { findDeck } from '@/domain/deckTree';
import { formatInterval } from '@/domain/format';
import { tagChoices } from '@/domain/tags';
import { CardState } from '@/domain/types';
import type { CardListItem } from '@/data/noteRepository';
import { useServices } from '@/services';
import { EmptyState, Group, MenuRow, Screen, TextRow } from '@/ui/kit';
import { testIDs } from '@/ui/testIDs';
import { useFocusedQuery } from '@/ui/useFocusedQuery';
import { useSingleFlight } from '@/ui/useSingleFlight';

const LIMIT = 200;
const TAG_LIMIT = 100;

export function CardListScreen({ deckId, query, onEdit }: { deckId: number; query: string; onEdit: (cardId: number) => void }) {
  const { decks, notes, study } = useServices();
  const search = useDeferredValue(query.trim());
  const [tag, setTag] = useState('');
  const { data, reload } = useFocusedQuery(
    useCallback(async () => {
      const now = Date.now();
      const deck = findDeck(await decks.tree(now), deckId);
      if (!deck) return { now, cards: [] };
      return { now, cards: await notes.search(deck.scopeIds, search, LIMIT, tag) };
    }, [decks, notes, deckId, search, tag]),
  );
  // Apart from the search, which changes with every letter.
  const { data: tags } = useFocusedQuery(
    useCallback(async () => {
      const deck = findDeck(await decks.tree(Date.now()), deckId);
      return tagChoices(deck ? await notes.tags(deck.scopeIds) : [], TAG_LIMIT);
    }, [decks, notes, deckId]),
  );
  const { run } = useSingleFlight('Could Not Change the Card');

  if (!data || !tags) return null;
  if (data.cards.length === 0 && !tag) {
    return search ? (
      <EmptyState title="No Results" symbol="magnifyingglass" message="Search by the word or its meaning." />
    ) : (
      <EmptyState title="No Cards" symbol="rectangle.stack" message="Cards you add to this deck appear here." />
    );
  }
  const change = (action: () => Promise<void>) =>
    void run(async () => {
      await action();
      await reload();
    });
  return (
    <Screen testID={testIDs.cards.screen}>
      {tags.choices.length > 0 ? (
        <Group footer={tags.isComplete ? undefined : 'This deck has many tags. Search to find cards by the others.'}>
          <MenuRow
            opens="choices"
            title="Tag"
            value={tag || 'All'}
            testID={testIDs.cards.tag}
            items={['', ...tags.choices].map((name) => ({ title: name || 'All', testID: testIDs.cards.tagChoice(name || 'All'), onPress: () => setTag(name) }))}
          />
        </Group>
      ) : null}
      {data.cards.length === 0 ? <Group><TextRow testID={testIDs.cards.none}>No cards with this text and tag.</TextRow></Group> : null}
      <Group footer={data.cards.length === LIMIT ? `The first ${LIMIT} cards are shown. Search to find others.` : undefined}>
        {data.cards.map((card) => (
          <MenuRow
            opens="actions"
            key={card.id}
            testID={testIDs.cards.row(card.title)}
            title={card.title || 'Card without text'}
            subtitle={card.subtitle}
            value={statusOf(card, data.now)}
            symbol={card.flagged ? { name: 'flag.fill', label: 'Flagged' } : undefined}
            items={[
              ...(card.isOwn ? [{ title: 'Edit', symbol: 'pencil' as const, testID: testIDs.cards.edit, onPress: () => onEdit(card.id) }] : []),
              {
                title: card.flagged ? 'Remove Flag' : 'Flag',
                symbol: card.flagged ? 'flag.slash' : 'flag',
                testID: testIDs.cards.flag,
                onPress: () => change(() => study.setFlagged(card.id, !card.flagged)),
              },
              ...(isBuried(card, data.now)
                ? [{ title: 'Study Today', symbol: 'sun.max' as const, testID: testIDs.cards.unbury, onPress: () => change(() => study.bury(card.id, 0)) }]
                : []),
              {
                title: card.suspended ? 'Return to Study' : 'Suspend',
                symbol: card.suspended ? 'play' : 'pause',
                testID: testIDs.cards.suspend,
                onPress: () => change(() => study.setSuspended(card.id, !card.suspended)),
              },
            ]}
          />
        ))}
      </Group>
    </Screen>
  );
}

const isBuried = (card: CardListItem, now: number) => !card.suspended && card.buriedUntil > now;

function statusOf(card: CardListItem, now: number): string {
  if (card.suspended) return 'Suspended';
  if (isBuried(card, now)) return 'Tomorrow';
  if (card.state === CardState.New) return 'New';
  return card.due <= now ? 'Due' : `In ${formatInterval(card.due - now)}`;
}
