import { useState } from 'react';

import { useServices } from '@/services';
import { Group, MenuRow, TextRow } from '@/ui/kit';
import { testIDs } from '@/ui/testIDs';

import { saveWord } from './saveWord';
import { useTargetDeck } from './useTargetDeck';
import { WordForm } from './WordForm';

interface Props {
  /** Missing when the text comes from another app: then the form asks for a deck. */
  deckId: number | undefined;
  initial?: { word: string; sentence: string };
  onDirtyChange: (dirty: boolean) => void;
}

/** Stays open after saving: words are usually added several at a time. */
export function CardForm({ deckId, initial, onDirtyChange }: Props) {
  const { notes, media } = useServices();
  const deck = useTargetDeck(deckId);
  const [added, setAdded] = useState<string[]>([]);
  return (
    <WordForm
      initial={initial}
      saveTitle="Add"
      repeats
      onDirtyChange={onDirtyChange}
      onSave={async (word, photo) => {
        await saveWord({ notes, media }, await deck.resolve(), word, photo === 'keep' ? null : photo);
        setAdded([...added, word.word]);
      }}>
      {added.length > 0 ? (
        <Group>
          <TextRow testID={testIDs.cardForm.added}>{`Added: ${added.join(', ')}`}</TextRow>
        </Group>
      ) : null}
      {deckId === undefined ? (
        <Group>
          <MenuRow
            opens="choices"
            title="Deck"
            value={deck.name}
            testID={testIDs.cardForm.deck}
            items={deck.names.map((name) => ({
              title: name,
              testID: testIDs.cardForm.deckChoice(name),
              onPress: () => deck.choose(name),
            }))}
          />
        </Group>
      ) : null}
    </WordForm>
  );
}
