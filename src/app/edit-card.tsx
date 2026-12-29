import { Stack, useLocalSearchParams, useRouter } from 'expo-router';

import { EditWord } from '@/features/cards/EditWord';
import { HeaderButton } from '@/ui/kit';
import { testIDs } from '@/ui/testIDs';
import { useDiscardGuard } from '@/ui/useDiscardGuard';

export default function EditCardRoute() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const { dirty, setDirty, close } = useDiscardGuard('Discard Your Changes?');
  return (
    <>
      <Stack.Screen
        options={{
          gestureEnabled: !dirty,
          headerLeft: () => <HeaderButton label="Close" symbol="xmark" testID={testIDs.cardForm.close} onPress={close} />,
        }}
      />
      <EditWord cardId={Number(id)} onDirtyChange={setDirty} onSaved={() => router.back()} />
    </>
  );
}
