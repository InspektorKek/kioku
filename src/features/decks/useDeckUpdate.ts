import { Alert } from 'react-native';

import { isVersioned } from '@/data/deckSource';
import type { DeckNode } from '@/domain/deckTree';
import { useServices } from '@/services';
import { useSingleFlight } from '@/ui/useSingleFlight';

/** Only a deck that came from GitHub has versions to compare. */
export const canCheckForUpdates = (deck: DeckNode): boolean => deck.source !== null && isVersioned(deck.source);

export function useDeckUpdate(onUpdate: (source: string) => void) {
  const { downloads } = useServices();
  const { run } = useSingleFlight('Could Not Check for Updates');
  return ({ source, sourceVersion, title }: DeckNode) =>
    void run(async () => {
      if (!source) return;
      const { version } = await downloads.newest(source);
      if (version === sourceVersion) {
        Alert.alert('Up to Date', `“${title}” ${version ?? ''} is the newest version.`);
        return;
      }
      Alert.alert(`Version ${version} Is Available`, `You have ${sourceVersion ?? 'an older version'}. Your progress stays.`, [
        { text: 'Not Now', style: 'cancel' },
        { text: 'Update', onPress: () => onUpdate(source) },
      ]);
    });
}
