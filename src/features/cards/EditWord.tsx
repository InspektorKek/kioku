import { useCallback } from 'react';

import { useServices } from '@/services';
import { EmptyState } from '@/ui/kit';
import { useFocusedQuery } from '@/ui/useFocusedQuery';

import { changeWord } from './saveWord';
import { WordForm } from './WordForm';

interface Props {
  cardId: number;
  onDirtyChange: (dirty: boolean) => void;
  onSaved: () => void;
}

/** Changes the text and the photo of an own word. What you know about it stays. */
export function EditWord({ cardId, onDirtyChange, onSaved }: Props) {
  const { notes, media, photos } = useServices();
  const { data } = useFocusedQuery(useCallback(() => notes.ownWord(cardId), [notes, cardId]));
  if (data === undefined) return null;
  if (data === null) return <EmptyState title="Word Not Found" symbol="questionmark" message="It was deleted, maybe on another device." />;
  return (
    <WordForm
      initial={data}
      initialPhoto={data.mediaKey && photos.stored(data.mediaKey)}
      saveTitle="Save"
      onDirtyChange={onDirtyChange}
      onSave={async (word, photo) => {
        await changeWord({ notes, media }, cardId, word, photo);
        onSaved();
      }}
    />
  );
}
