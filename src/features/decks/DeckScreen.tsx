import { useState } from 'react';

import { DIFFICULT, type PracticeKind } from '@/data/studyRepository';
import { dueToday, type DeckNode } from '@/domain/deckTree';
import { pluralize } from '@/domain/format';
import { STAGES, type StageCounts } from '@/domain/stages';
import { useServices } from '@/services';
import {
  ActionRow,
  EmptyState,
  Group,
  NavigationRow,
  OfferRow,
  PrimaryButton,
  Screen,
  StepperRow,
  TextRow,
  ValueRow,
} from '@/ui/kit';
import { testIDs } from '@/ui/testIDs';
import { useSingleFlight } from '@/ui/useSingleFlight';

import { DeckRow } from './DeckRow';
import { LevelList } from './LevelList';
import type { useDeck } from './useDecks';

type Query = ReturnType<typeof useDeck>;

interface Props extends Pick<Query, 'data' | 'reload'> {
  onStudy: () => void;
  /** Studies new cards also when the daily limit is reached. */
  onLearnMore: () => void;
  /** Goes through the marked or the difficult cards, whatever is due. */
  onPractice: (kind: PracticeKind) => void;
  onOpenDeck: (deck: DeckNode) => void;
  onBrowse: () => void;
  onAddCard: () => void;
}

export function DeckScreen({ data, reload, onStudy, onLearnMore, onPractice, onOpenDeck, onBrowse, onAddCard }: Props) {
  if (data === undefined) return null;
  if (data === null) {
    return <EmptyState title="Deck Not Found" symbol="rectangle.stack" message="It may have been deleted." />;
  }
  const { deck, isRoot, practice, stages } = data;
  return (
    <Screen testID={testIDs.deck.screen}>
      <Group title="Today">
        {deck.locked ? (
          <StartLevel deck={deck} onStarted={onLearnMore} />
        ) : dueToday(deck) > 0 ? (
          <PrimaryButton title="Study Now" testID={testIDs.deck.study} onPress={onStudy} />
        ) : (
          <TextRow testID={testIDs.deck.done}>
            {deck.total === 0 ? 'Add a card to start studying.' : 'All done for today.'}
          </TextRow>
        )}
        {deck.unseen > 0 && deck.new === 0 ? (
          <ActionRow title="Learn New Cards" symbol="plus.circle" testID={testIDs.deck.more} onPress={onLearnMore} />
        ) : null}
        <ValueRow label={deck.course ? 'Lessons' : 'New'} value={String(deck.new)} testID={testIDs.deck.count('new')} />
        {deck.course ? null : <ValueRow label="Learning" value={String(deck.learning)} testID={testIDs.deck.count('learning')} />}
        <ValueRow
          label={deck.course ? 'Reviews' : 'To review'}
          value={String(deck.course ? deck.learning + deck.review : deck.review)}
          testID={testIDs.deck.count('review')}
        />
      </Group>
      {stages ? <StageList stages={stages} /> : null}
      {deck.course && deck.children.length > 0 ? <LevelList deck={deck} onOpen={onOpenDeck} /> : null}
      {!deck.course && deck.children.length > 0 ? (
        <Group title="Subdecks">
          {deck.children.map((child) => (
            <DeckRow key={child.id} deck={child} onOpen={onOpenDeck} />
          ))}
        </Group>
      ) : null}
      {practice.flagged + practice.difficult > 0 ? (
        <Group
          title="Practice"
          footer={`Any time, without a change to the schedule. Difficult cards are those you forgot at least ${DIFFICULT.times} times in ${DIFFICULT.days} days.`}>
          {PRACTICES.filter(({ kind }) => practice[kind] > 0).map(({ kind, title, symbol }) => (
            <OfferRow
              key={kind}
              title={title}
              symbol={symbol}
              subtitle={pluralize(practice[kind], 'card')}
              action="Practice"
              testID={testIDs.deck.practice(kind)}
              onPress={() => onPractice(kind)}
            />
          ))}
        </Group>
      ) : null}
      <Group title="Cards">
        <NavigationRow
          title="Browse Cards"
          value={pluralize(deck.total, 'card')}
          testID={testIDs.deck.browse}
          onPress={onBrowse}
        />
        {deck.course ? null : (
          <ActionRow title="Add Card" symbol="plus" testID={testIDs.deck.addCard} onPress={onAddCard} />
        )}
      </Group>
      {isRoot ? <NewCardsLimit deck={deck} onSaved={reload} /> : null}
    </Screen>
  );
}

const PRACTICES = [
  { kind: 'flagged', title: 'Flagged Cards', symbol: 'flag' },
  { kind: 'difficult', title: 'Difficult Cards', symbol: 'exclamationmark.arrow.circlepath' },
] as const;

/** Where the cards of a course are on the way from the lesson to long-term memory. */
function StageList({ stages }: { stages: StageCounts }) {
  return (
    <Group title="Stages" footer={STAGES_HELP}>
      {STAGES.map(({ name }) => (
        <ValueRow key={name} label={name} value={String(stages[name])} testID={testIDs.deck.stage(name)} />
      ))}
    </Group>
  );
}

const STAGES_HELP = `Right answers move a card up, a wrong one back to ${STAGES[0].name}. ${STAGES.slice(1)
  .map(({ name, fromDays }) => `${name}: returns after ${fromDays === 365 ? 'a year' : `${fromDays} days`} or more.`)
  .join(' ')}`;

/** A level that is not open yet: nothing stops who already knows what comes before it. */
function StartLevel({ deck, onStarted }: { deck: DeckNode; onStarted: () => void }) {
  const { courses } = useServices();
  const { run } = useSingleFlight('Could Not Open the Level');
  const start = () =>
    run(async () => {
      await courses.openLevel(deck.id);
      onStarted();
    });
  return <PrimaryButton title="Start This Level" testID={testIDs.deck.startLevel} onPress={() => void start()} />;
}

function NewCardsLimit({ deck, onSaved }: { deck: DeckNode; onSaved: () => Promise<void> }) {
  const { decks } = useServices();
  const [limit, setLimit] = useState(deck.newPerDay);
  const { run } = useSingleFlight('Could Not Save');
  const change = (value: number) =>
    run(async () => {
      await decks.setNewPerDay(deck.id, value);
      setLimit(value);
      await onSaved();
    });
  return (
    <Group title="Options" footer="Every new card returns several times in the following weeks. 10 to 20 a day is a steady pace.">
      <StepperRow
        testID={testIDs.deck.newPerDay}
        label={`New cards a day: ${limit}`}
        value={limit}
        min={0}
        max={200}
        step={5}
        onChange={(value) => void change(value)}
      />
    </Group>
  );
}
