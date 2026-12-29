import { useRouter } from 'expo-router';
import { useState } from 'react';
import { Alert } from 'react-native';

/** Asks before a form with unsaved input closes. */
export function useDiscardGuard(title: string, startsDirty = false) {
  const router = useRouter();
  const [dirty, setDirty] = useState(startsDirty);
  const close = () => {
    if (!dirty) return router.back();
    Alert.alert(title, undefined, [
      { text: 'Keep Editing', style: 'cancel' },
      { text: 'Discard', style: 'destructive', onPress: () => router.back() },
    ]);
  };
  return { dirty, setDirty, close };
}
