import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';

import { CardListScreen } from '@/features/cards/CardListScreen';

export default function CardsRoute() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const [query, setQuery] = useState('');
  return (
    <>
      <Stack.SearchBar
        placeholder="Search this deck"
        autoCapitalize="none"
        hideWhenScrolling={false}
        onChangeText={(event) => setQuery(event.nativeEvent.text)}
        onCancelButtonPress={() => setQuery('')}
      />
      <CardListScreen deckId={Number(id)} query={query} onEdit={(cardId) => router.push({ pathname: '/edit-card', params: { id: cardId } })} />
    </>
  );
}
