import { COURSES, KNOWN_TO_UNLOCK } from '@/domain/courses';
import type { DeckNode } from '@/domain/deckTree';
import { formatKnown } from '@/domain/format';
import { Group, ProgressRow } from '@/ui/kit';
import { testIDs } from '@/ui/testIDs';

import { DeckRow } from './DeckRow';

/** The levels of a course, with how much of each is known. */
export function LevelList({ deck, onOpen }: { deck: DeckNode; onOpen: (level: DeckNode) => void }) {
  const days = COURSES.find((course) => course.id === deck.course)?.knownDays ?? 1;
  return (
    <>
      <Group title="Progress">
        <ProgressRow
          testID={testIDs.deck.progress}
          label={formatKnown(deck)}
          value={deck.total === 0 ? 0 : deck.known / deck.total}
        />
      </Group>
      <Group
        title="Levels"
        footer={`Open any level to start it. By itself the next one opens when you know ${KNOWN_TO_UNLOCK * 100}% of the current one. You know a card when it returns after ${days === 1 ? 'a day' : `${days} days`} or later.`}>
        {deck.children.map((level) => (
          <DeckRow key={level.id} deck={level} onOpen={onOpen} />
        ))}
      </Group>
    </>
  );
}
