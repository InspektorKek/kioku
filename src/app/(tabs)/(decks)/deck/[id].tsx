import { Stack, useLocalSearchParams, useRouter } from 'expo-router';

import { DeckScreen } from '@/features/decks/DeckScreen';
import { canCheckForUpdates, useDeckUpdate } from '@/features/decks/useDeckUpdate';
import { useDeck } from '@/features/decks/useDecks';
import { useDeleteDeck } from '@/features/decks/useDeleteDeck';
import { HeaderMenu } from '@/ui/kit';
import { routeParam } from '@/ui/routeParam';
import { testIDs } from '@/ui/testIDs';

export default function DeckRoute() {
  const params = useLocalSearchParams<{ id: string }>();
  const id = Number(params.id);
  const router = useRouter();
  const { data, reload } = useDeck(id);
  const confirmDelete = useDeleteDeck(() => router.back());
  const checkForUpdates = useDeckUpdate((link) => router.push({ pathname: '/import', params: { link: routeParam(link) } }));
  const deck = data?.deck;
  return (
    <>
      <Stack.Screen
        options={{
          title: deck?.title ?? '',
          headerRight: () =>
            deck ? (
              <HeaderMenu
                label="Deck Actions"
                symbol="ellipsis"
                testID={testIDs.deck.menu}
                items={[
                  {
                    title: 'Rename',
                    symbol: 'pencil',
                    testID: testIDs.deck.rename,
                    onPress: () => router.push({ pathname: '/deck-form', params: { id, name: routeParam(deck.title) } }),
                  },
                  ...(canCheckForUpdates(deck)
                    ? [{ title: 'Check for Updates', symbol: 'arrow.triangle.2.circlepath' as const, testID: testIDs.deck.update, onPress: () => checkForUpdates(deck) }]
                    : []),
                  {
                    title: 'Delete',
                    symbol: 'trash',
                    testID: testIDs.deck.remove,
                    destructive: true,
                    onPress: () => confirmDelete(deck),
                  },
                ]}
              />
            ) : null,
        }}
      />
      <DeckScreen
        data={data}
        reload={reload}
        onStudy={() => router.push({ pathname: '/study/[id]', params: { id } })}
        onLearnMore={() => router.push({ pathname: '/study/[id]', params: { id, more: 'yes' } })}
        onPractice={(practice) => router.push({ pathname: '/study/[id]', params: { id, practice } })}
        onOpenDeck={(child) => router.push({ pathname: '/deck/[id]', params: { id: child.id } })}
        onBrowse={() => router.push({ pathname: '/cards/[id]', params: { id } })}
        onAddCard={() => router.push({ pathname: '/add-card', params: { deckId: id } })}
      />
    </>
  );
}
