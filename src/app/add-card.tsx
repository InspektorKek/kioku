import { Stack, useLocalSearchParams } from 'expo-router';

import { sortSharedText } from '@/domain/sharedText';
import { CardForm } from '@/features/cards/CardForm';
import { HeaderButton } from '@/ui/kit';
import { testIDs } from '@/ui/testIDs';
import { useDiscardGuard } from '@/ui/useDiscardGuard';

export default function AddCardRoute() {
  const { deckId, text } = useLocalSearchParams<{ deckId?: string; text?: string }>();
  const { dirty, setDirty, close } = useDiscardGuard('Discard This Card?', Boolean(text));
  return (
    <>
      <Stack.Screen
        options={{
          gestureEnabled: !dirty,
          headerLeft: () => <HeaderButton label="Close" symbol="xmark" testID={testIDs.cardForm.close} onPress={close} />,
        }}
      />
      <CardForm
        // A second shared text starts a new form.
        key={text}
        deckId={deckId === undefined ? undefined : Number(deckId)}
        initial={text ? sortSharedText(text) : undefined}
        onDirtyChange={setDirty}
      />
    </>
  );
}
