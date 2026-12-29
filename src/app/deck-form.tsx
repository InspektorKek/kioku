import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';

import { DeckForm, useSaveDeck } from '@/features/decks/DeckForm';
import { HeaderButton } from '@/ui/kit';
import { testIDs } from '@/ui/testIDs';
import { useSingleFlight } from '@/ui/useSingleFlight';

export default function DeckFormRoute() {
  const params = useLocalSearchParams<{ id?: string; name?: string }>();
  const router = useRouter();
  const [name, setName] = useState(params.name ?? '');
  const [error, setError] = useState<string | null>(null);
  const saveDeck = useSaveDeck(params.id === undefined ? undefined : Number(params.id));
  const { run, busy } = useSingleFlight('Could Not Save');
  const canSave = !busy && name.trim() !== '' && name.trim() !== params.name;
  const save = () => {
    if (!canSave) return;
    void run(async () => {
      const problem = await saveDeck(name);
      setError(problem);
      if (!problem) router.back();
    });
  };
  return (
    <>
      <Stack.Screen
        options={{
          title: params.id ? 'Rename Deck' : 'New Deck',
          headerLeft: () => (
            <HeaderButton label="Cancel" symbol="xmark" testID={testIDs.deckForm.cancel} onPress={() => router.back()} />
          ),
          headerRight: () => (
            <HeaderButton
              label="Save"
              symbol="checkmark"
              testID={testIDs.deckForm.save}
              disabled={!canSave}
              onPress={save}
            />
          ),
        }}
      />
      <DeckForm initial={params.name} error={error} onChange={setName} onSave={save} />
    </>
  );
}
