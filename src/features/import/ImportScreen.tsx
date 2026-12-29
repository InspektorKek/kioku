import { useState } from 'react';

import { pluralize } from '@/domain/format';
import { EmptyState, Group, PrimaryButton, ProgressRow, Screen, TextRow, ToggleRow, ValueRow } from '@/ui/kit';
import { testIDs } from '@/ui/testIDs';

import type { ImportState } from './useImport';

const MAX_DECKS = 20;

export function ImportScreen({ state, onStudy }: { state: ImportState; onStudy: (deckId: number) => void }) {
  if (state.step === 'failed') {
    return <EmptyState testID={testIDs.import.error} title="Could Not Import" symbol="exclamationmark.triangle" message={state.message} />;
  }
  return <Screen>{contentFor(state, onStudy)}</Screen>;
}

function contentFor(state: Exclude<ImportState, { step: 'failed' }>, onStudy: (deckId: number) => void) {
  switch (state.step) {
    case 'downloading':
      return (
        <Group>
          <ProgressRow
            testID={testIDs.import.progress}
            label={state.progress === null ? 'Downloading the deck…' : `Downloading the deck, ${Math.round(state.progress * 100)}%`}
            value={state.progress}
          />
        </Group>
      );
    case 'reading':
      return (
        <Group>
          <ProgressRow label="Reading the deck…" value={null} />
        </Group>
      );
    case 'preview':
      return <Preview {...state} />;
    case 'importing':
      return (
        <Group footer="Cancel leaves no part of the deck behind.">
          <ProgressRow
            testID={testIDs.import.progress}
            label={`Importing cards and media, ${Math.round(state.progress * 100)}%`}
            value={state.progress}
          />
        </Group>
      );
    case 'done': {
      const { summary, deckId } = state;
      return (
        <Group>
          <TextRow testID={testIDs.import.summary}>
            {summary.updated > 0
              ? `${pluralize(summary.added, 'card')} added, ${pluralize(summary.updated, 'card')} updated.`
              : `${pluralize(summary.added, 'card')} added.`}
          </TextRow>
          {deckId === undefined ? null : (
            <PrimaryButton title="Start Studying" testID={testIDs.import.study} onPress={() => onStudy(deckId)} />
          )}
        </Group>
      );
    }
  }
}

function Preview({ preview, start }: Extract<ImportState, { step: 'preview' }>) {
  const [keepProgress, setKeepProgress] = useState(true);
  const hidden = preview.decks.length - MAX_DECKS;
  return (
    <>
      <Group footer="If you already study this deck here, your progress in Kioku stays.">
        <PrimaryButton
          title={`Import ${pluralize(preview.cards, 'Card')}`}
          testID={testIDs.import.start}
          onPress={() => start({ keepProgress })}
        />
      </Group>
      {preview.studied > 0 ? (
        <Group footer={`${pluralize(preview.studied, 'card')} already studied in Anki. Turn this off to start from the beginning.`}>
          <ToggleRow label="Keep Anki Progress" testID={testIDs.import.keepProgress} value={keepProgress} onChange={setKeepProgress} />
        </Group>
      ) : null}
      <Group title="Decks" footer={hidden > 0 ? `And ${pluralize(hidden, 'more deck')}.` : undefined}>
        {preview.decks.slice(0, MAX_DECKS).map((deck) => (
          <ValueRow key={deck.name} label={deck.name.replaceAll('::', ' › ')} value={pluralize(deck.cards, 'card')} />
        ))}
      </Group>
      <Group title="Contents">
        <ValueRow label="Notes" value={preview.notes.toLocaleString('en')} />
        <ValueRow label="Images and sounds" value={preview.media.toLocaleString('en')} />
      </Group>
    </>
  );
}
