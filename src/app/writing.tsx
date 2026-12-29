import { Stack, useLocalSearchParams, useRouter } from 'expo-router';

import { writableSigns } from '@/data/strokes';
import { WritingScreen } from '@/features/writing/WritingScreen';
import { HeaderButton } from '@/ui/kit';
import { testIDs } from '@/ui/testIDs';

export default function WritingRoute() {
  const { text } = useLocalSearchParams<{ text: string }>();
  const router = useRouter();
  return (
    <>
      <Stack.Screen
        options={{
          headerLeft: () => (
            <HeaderButton label="Close" symbol="xmark" testID={testIDs.writing.close} onPress={() => router.back()} />
          ),
        }}
      />
      <WritingScreen signs={writableSigns(text)} />
    </>
  );
}
