import * as DocumentPicker from 'expo-document-picker';
import { Stack, useRouter } from 'expo-router';

import { DeckListScreen } from '@/features/decks/DeckListScreen';
import { HeaderMenu } from '@/ui/kit';
import { routeParam } from '@/ui/routeParam';
import { testIDs } from '@/ui/testIDs';
import { useSingleFlight } from '@/ui/useSingleFlight';

export default function DecksRoute() {
  const router = useRouter();
  const { run } = useSingleFlight('Could Not Open the File');
  const chooseFile = () =>
    void run(async () => {
      const result = await DocumentPicker.getDocumentAsync({ type: '*/*' });
      if (!result.canceled) router.push({ pathname: '/import', params: { uri: routeParam(result.assets[0].uri) } });
    });
  return (
    <>
      <Stack.Screen
        options={{
          headerRight: () => (
            <HeaderMenu
              label="Add"
              symbol="plus"
              testID={testIDs.decks.menu}
              items={[
                { title: 'Import Anki Deck', symbol: 'square.and.arrow.down', testID: testIDs.decks.import, onPress: chooseFile },
                { title: 'Import from Link', symbol: 'link', testID: testIDs.decks.importLink, onPress: () => router.push('/import-link') },
                { title: 'New Deck', symbol: 'rectangle.stack.badge.plus', testID: testIDs.decks.create, onPress: () => router.push('/deck-form') },
              ]}
            />
          ),
        }}
      />
      <DeckListScreen
        onImport={chooseFile}
        onOpenDeck={(id) => router.push({ pathname: '/deck/[id]', params: { id } })}
      />
    </>
  );
}
