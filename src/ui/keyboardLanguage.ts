import { requireOptionalNativeModule } from 'expo';

export type Language = 'ja' | 'en';

/** From modules/keyboard-language; missing on Android. */
const keyboard = requireOptionalNativeModule<{ use(language: string | null): Promise<void> }>('KeyboardLanguage');

/** Null leaves the keyboard that was used last. Without a keyboard for the language nothing changes. */
export const openKeyboardIn = (language: Language | null): void => void keyboard?.use(language);
