import { clearSharedPayloads, getSharedPayloads } from 'expo-sharing';

const MAX_LENGTH = 500;

/** The text another app handed over with Share, or an empty string. It can be taken once. */
export function takeSharedText(): string {
  const text = getSharedPayloads().find((payload) => payload.shareType === 'text')?.value ?? '';
  clearSharedPayloads();
  // By characters: half of an emoji could not become part of an address.
  return Array.from(text.trim()).slice(0, MAX_LENGTH).join('');
}
