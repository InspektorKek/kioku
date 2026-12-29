import { COURSES } from '@/domain/courses';
import { dueToday, sumCounts, type DeckNode } from '@/domain/deckTree';
import { formatDuration, pluralize } from '@/domain/format';
import { ActionRow, EmptyState, Group, OfferRow, Screen, ValueRow } from '@/ui/kit';
import { testIDs } from '@/ui/testIDs';

import { DeckRow } from './DeckRow';
import { useAddCourse } from './useAddCourse';
import { useDecks } from './useDecks';

interface Props {
  onImport: () => void;
  onOpenDeck: (deckId: number) => void;
}

export function DeckListScreen({ onImport, onOpenDeck }: Props) {
  const { data, error } = useDecks();
  const { add } = useAddCourse(onOpenDeck);
  if (error && !data) {
    return <EmptyState title="Decks Unavailable" symbol="exclamationmark.triangle" message="Close the app and open it again." />;
  }
  if (!data) return null;
  const own = data.tree.filter((deck) => !deck.course);
  const due = dueToday(sumCounts(data.tree));
  const open = (deck: DeckNode) => onOpenDeck(deck.id);
  return (
    <Screen testID={testIDs.decks.screen}>
      {data.tree.length > 0 ? (
        <Group title="Today">
          <ValueRow
            testID={testIDs.decks.today}
            label="To study"
            value={due === 0 ? 'All done' : `${pluralize(due, 'card')} · ${formatDuration(due * data.averageAnswer)}`}
          />
          {data.streak > 0 ? <ValueRow label="Streak" value={pluralize(data.streak, 'day')} /> : null}
        </Group>
      ) : null}
      {/* A course keeps its place when it starts, and stands above the list that grows. */}
      <Group title="Courses">
        {COURSES.map((course) => {
          const deck = data.tree.find((root) => root.course === course.id);
          return deck ? (
            <DeckRow key={course.id} deck={deck} symbol={course.symbol} onOpen={open} />
          ) : (
            <OfferRow
              key={course.id}
              testID={testIDs.decks.course(course.id)}
              title={course.title}
              subtitle={course.subtitle}
              symbol={course.symbol}
              action="Start"
              onPress={() => add(course.id)}
            />
          );
        })}
      </Group>
      {own.length > 0 ? (
        <Group title="My Decks">
          {own.map((deck) => (
            <DeckRow key={deck.id} deck={deck} symbol="rectangle.stack" onOpen={open} />
          ))}
        </Group>
      ) : (
        <Group title="My Decks" footer="Import a deck exported from Anki (.apkg) and start studying right away.">
          <ActionRow
            title="Import Anki Deck"
            symbol="square.and.arrow.down"
            testID={testIDs.decks.emptyImport}
            onPress={onImport}
          />
        </Group>
      )}
    </Screen>
  );
}
