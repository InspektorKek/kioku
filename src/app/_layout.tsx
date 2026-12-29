import { DarkTheme, DefaultTheme, Stack, ThemeProvider } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { useEffect, useState } from 'react';
import { useColorScheme } from 'react-native';

import { useOutsideSync } from '@/features/settings/useOutsideSync';
import { openServices, ServicesProvider, type Services } from '@/services';
import { HANDOVER, LaunchDaruma } from '@/ui/daruma/LaunchDaruma';
import { EmptyState } from '@/ui/kit';
import { messageOf } from '@/ui/useSingleFlight';

void SplashScreen.preventAutoHideAsync();
SplashScreen.setOptions({ duration: HANDOVER, fade: true });

/** Puts the tabs under a modal that was opened from a file or a link. */
export const unstable_settings = { anchor: '(tabs)' };

function OutsideSync() {
  useOutsideSync();
  return null;
}

export default function RootLayout() {
  const [services, setServices] = useState<Services>();
  const [error, setError] = useState<string>();

  useEffect(() => {
    openServices().then(setServices, (reason: unknown) => setError(messageOf(reason)));
  }, []);

  return (
    <>
      {error ? <EmptyState title="Could Not Open Your Decks" symbol="exclamationmark.triangle" message={error} /> : null}
      {services ? <App services={services} /> : null}
      <LaunchDaruma leaving={Boolean(services ?? error)} onReady={() => SplashScreen.hide()} />
    </>
  );
}

function App({ services }: { services: Services }) {
  // Navigation bars take their colours from this theme, not from the system.
  const theme = useColorScheme() === 'dark' ? DarkTheme : DefaultTheme;
  return (
    <ServicesProvider services={services}>
      <OutsideSync />
      <ThemeProvider value={theme}>
        <Stack>
          <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
          <Stack.Screen name="study/[id]" options={{ presentation: 'fullScreenModal', title: '' }} />
          <Stack.Screen name="continue" options={{ presentation: 'fullScreenModal', headerShown: false, animation: 'none' }} />
          <Stack.Screen name="import" options={{ presentation: 'modal', title: 'Import Deck' }} />
          <Stack.Screen name="import-link" options={{ presentation: 'modal', title: 'Import from Link' }} />
          <Stack.Screen name="deck-form" options={{ presentation: 'modal' }} />
          <Stack.Screen name="add-card" options={{ presentation: 'modal', title: 'Add Card' }} />
          <Stack.Screen name="edit-card" options={{ presentation: 'modal', title: 'Edit Card' }} />
          {/* Full screen: pulling a sheet down would take over the downward strokes. */}
          <Stack.Screen name="writing" options={{ presentation: 'fullScreenModal', title: 'Stroke Order' }} />
        </Stack>
      </ThemeProvider>
    </ServicesProvider>
  );
}
