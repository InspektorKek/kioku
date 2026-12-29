import { Stack } from 'expo-router';
import { useRef, useState, type ReactNode } from 'react';

import type { NewWord } from '@/data/noteRepository';
import { useServices } from '@/services';
import { ActionRow, FieldRow, Group, HeaderButton, PhotoRow, Screen, type FieldRef } from '@/ui/kit';
import { testIDs } from '@/ui/testIDs';
import { useSingleFlight } from '@/ui/useSingleFlight';

const EMPTY = { word: '', reading: '', meaning: '', sentence: '' };

interface Props {
  initial?: Partial<typeof EMPTY>;
  /** Address of the photo that the word already has. */
  initialPhoto?: string | null;
  saveTitle: string;
  /** `photo` is `keep` when the user did not touch it. */
  onSave: (word: NewWord, photo: Uint8Array | null | 'keep') => Promise<void>;
  /** Empties the form after each save, for the next word. */
  repeats?: boolean;
  onDirtyChange: (dirty: boolean) => void;
  children?: ReactNode;
}

export function WordForm({ initial, initialPhoto = null, saveTitle, onSave, repeats, onDirtyChange, children }: Props) {
  const { photos, temporary } = useServices();
  const [start, setStart] = useState({ round: 0, word: { ...EMPTY, ...initial }, photo: initialPhoto });
  const [word, setWord] = useState(start.word);
  const [photo, setPhoto] = useState(start.photo);
  const { run, busy } = useSingleFlight('Could Not Save');
  const { run: runPhoto, busy: preparing } = useSingleFlight('No Photo Added');
  const text = useRef<FieldRef>(null);
  const reading = useRef<FieldRef>(null);
  const meaning = useRef<FieldRef>(null);
  const sentence = useRef<FieldRef>(null);

  const reportDirty = (texts: typeof EMPTY, picture: string | null) =>
    onDirtyChange(picture !== initialPhoto || (Object.keys(EMPTY) as (keyof typeof EMPTY)[]).some((name) => texts[name].trim() !== (repeats ? '' : start.word[name])));
  const change = (part: Partial<typeof EMPTY>) => {
    const next = { ...word, ...part };
    setWord(next);
    reportDirty(next, photo);
  };
  const showPhoto = (picture: string | null) => {
    setPhoto(picture);
    reportDirty(word, picture);
  };
  const addPhoto = (pick: () => Promise<string | null>) =>
    void runPhoto(async () => {
      // The keyboard would come back after the picker and cover the photo.
      await Promise.all([text, reading, meaning, sentence].map((field) => field.current?.blur()));
      const picture = await pick();
      if (picture) showPhoto(picture);
    });
  // A photo that is still being prepared would end up on the next word.
  const canSave = !busy && !preparing && word.word.trim() !== '' && word.meaning.trim() !== '';
  const save = () => {
    if (!canSave) return;
    void run(async () => {
      const entry = { word: word.word.trim(), reading: word.reading.trim(), meaning: word.meaning.trim(), sentence: word.sentence.trim() };
      await onSave(entry, photo === start.photo ? 'keep' : photo === null ? null : await photos.read(photo));
      // Stored now. The address of a stored photo is not temporary and stays.
      if (photo) temporary.discard(photo);
      onDirtyChange(false);
      if (!repeats) return;
      setStart({ round: start.round + 1, word: EMPTY, photo: null });
      setWord(EMPTY);
      setPhoto(null);
    });
  };

  return (
    <Screen>
      {/* In the bar, where the keyboard never covers it. */}
      <Stack.Screen
        options={{ headerRight: () => <HeaderButton label={saveTitle} testID={testIDs.cardForm.save} disabled={!canSave} onPress={save} /> }}
      />
      {/* The key empties the native fields after each saved word. */}
      <Group key={start.round} footer="The reading and the sentence are optional and appear with the answer.">
        <FieldRow
          ref={text}
          testID={testIDs.cardForm.word}
          placeholder="Word, for example 食べる"
          initial={start.word.word}
          autoFocus={!start.word.word}
          kind="japanese"
          onChange={(value) => change({ word: value })}
          returnKey="next"
          onReturn={() => void reading.current?.focus()}
        />
        <FieldRow
          ref={reading}
          testID={testIDs.cardForm.reading}
          placeholder="Reading, for example たべる"
          initial={start.word.reading}
          kind="japanese"
          onChange={(value) => change({ reading: value })}
          returnKey="next"
          onReturn={() => void meaning.current?.focus()}
        />
        <FieldRow
          ref={meaning}
          testID={testIDs.cardForm.meaning}
          placeholder="Meaning, for example to eat"
          initial={start.word.meaning}
          autoFocus={start.word.word !== '' && start.word.meaning === ''}
          kind="english"
          onChange={(value) => change({ meaning: value })}
          returnKey="next"
          onReturn={() => void sentence.current?.focus()}
        />
        <FieldRow
          ref={sentence}
          testID={testIDs.cardForm.sentence}
          placeholder="Sentence where you met it"
          initial={start.word.sentence}
          kind="japanese"
          onChange={(value) => change({ sentence: value })}
          returnKey="done"
          onReturn={save}
        />
      </Group>
      {children}
      <Group title="Photo" footer="What you saw when you met the word. It appears with the answer.">
        {photo ? <PhotoRow uri={photo} label="Photo of the word" testID={testIDs.cardForm.photo} /> : null}
        {photo ? (
          <ActionRow title="Remove Photo" symbol="trash" testID={testIDs.cardForm.removePhoto} onPress={() => { if (photo) temporary.discard(photo); showPhoto(null); }} />
        ) : null}
        {photo ? null : <ActionRow title="Take Photo" symbol="camera" testID={testIDs.cardForm.takePhoto} onPress={() => addPhoto(photos.take)} />}
        {photo ? null : (
          <ActionRow title="Choose Photo" symbol="photo.on.rectangle" testID={testIDs.cardForm.choosePhoto} onPress={() => addPhoto(photos.choose)} />
        )}
      </Group>
    </Screen>
  );
}
