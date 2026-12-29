import { Stack, useRouter } from 'expo-router';
import { useState } from 'react';

import { normalizeDeckLink } from '@/data/deckSource';
import { LinkForm } from '@/features/import/LinkForm';
import { HeaderButton } from '@/ui/kit';
import { routeParam } from '@/ui/routeParam';
import { testIDs } from '@/ui/testIDs';
import { messageOf } from '@/ui/useSingleFlight';

export default function ImportLinkRoute() {
  const router = useRouter();
  const [link, setLink] = useState('');
  const [error, setError] = useState<string | null>(null);
  const next = () => {
    if (link.trim() === '') return;
    try {
      router.replace({ pathname: '/import', params: { link: routeParam(normalizeDeckLink(link)) } });
    } catch (reason) {
      setError(messageOf(reason));
    }
  };
  return (
    <>
      <Stack.Screen
        options={{
          headerLeft: () => (
            <HeaderButton label="Cancel" symbol="xmark" testID={testIDs.importLink.cancel} onPress={() => router.back()} />
          ),
          headerRight: () => (
            <HeaderButton label="Download" symbol="checkmark" testID={testIDs.importLink.download} disabled={link.trim() === ''} onPress={next} />
          ),
        }}
      />
      <LinkForm error={error} onChange={setLink} onDownload={next} />
    </>
  );
}
