import { Stack, useLocalSearchParams, useRouter } from 'expo-router';

import { ImportScreen } from '@/features/import/ImportScreen';
import { useImport } from '@/features/import/useImport';
import { HeaderButton } from '@/ui/kit';
import { testIDs } from '@/ui/testIDs';

export default function ImportRoute() {
  const { uri, link } = useLocalSearchParams<{ uri?: string; link?: string }>();
  const router = useRouter();
  const state = useImport({ uri, link });
  const finished = state.step === 'done' || state.step === 'failed';
  return (
    <>
      <Stack.Screen
        options={{
          // A swipe must not cancel a running import by accident.
          gestureEnabled: state.step !== 'importing',
          headerLeft: () => (
            <HeaderButton
              label={finished ? 'Close' : 'Cancel'}
              symbol="xmark"
              testID={finished ? testIDs.import.close : testIDs.import.cancel}
              onPress={() => router.back()}
            />
          ),
        }}
      />
      <ImportScreen
        state={state}
        onStudy={(deckId) => {
          router.dismissTo({ pathname: '/deck/[id]', params: { id: deckId } });
          router.push({ pathname: '/study/[id]', params: { id: deckId } });
        }}
      />
    </>
  );
}
