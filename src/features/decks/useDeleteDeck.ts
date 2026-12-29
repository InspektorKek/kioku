import { Alert } from 'react-native';

import type { DeckNode } from '@/domain/deckTree';
import { pluralize } from '@/domain/format';
import { useServices } from '@/services';
import { useSingleFlight } from '@/ui/useSingleFlight';

export function useDeleteDeck(onDeleted: () => void) {
  const { decks, media } = useServices();
  const { run } = useSingleFlight('Could Not Delete');
  const remove = (id: number) =>
    run(async () => {
      const unusedMedia = await decks.remove(id);
      for (const key of unusedMedia) await media.remove(key);
      onDeleted();
    });
  return (deck: DeckNode) =>
    Alert.alert(
      `Delete “${deck.title}”?`,
      `This deletes ${pluralize(deck.total, 'card')} and all study progress. It cannot be undone.`,
      [
        { text: 'Cancel', style: 'cancel' },
        { text: 'Delete', style: 'destructive', onPress: () => void remove(deck.id) },
      ],
    );
}
