import { dueToday, type DeckNode } from '@/domain/deckTree';
import { formatKnown } from '@/domain/format';
import { NavigationRow, type Symbol } from '@/ui/kit';
import { testIDs } from '@/ui/testIDs';

/** A deck in any list: how far it is, and how many cards wait today. */
export function DeckRow({ deck, symbol, onOpen }: { deck: DeckNode; symbol?: Symbol; onOpen: (deck: DeckNode) => void }) {
  const due = deck.locked ? 0 : dueToday(deck);
  return (
    <NavigationRow
      testID={testIDs.decks.row(deck.name)}
      title={deck.title}
      subtitle={deck.locked ? 'Not started' : formatKnown(deck)}
      symbol={symbol}
      value={due > 0 ? due.toLocaleString('en') : undefined}
      valueLabel={`${due} to study`}
      onPress={() => onOpen(deck)}
    />
  );
}
