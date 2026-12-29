import { Stack } from 'expo-router';

export default function DecksLayout() {
  return (
    <Stack>
      <Stack.Screen name="index" options={{ title: 'Decks', headerLargeTitleEnabled: true }} />
      <Stack.Screen name="deck/[id]" options={{ title: '' }} />
      <Stack.Screen name="cards/[id]" options={{ title: 'Cards' }} />
    </Stack>
  );
}
