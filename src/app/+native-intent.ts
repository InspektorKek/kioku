import { takeSharedText } from '@/services/expoSharedText';

/** An address inside an address: encoded twice, because the router decodes twice and `#` or `?` may be in it. */
const encode = (text: string) => encodeURIComponent(encodeURIComponent(text));

/** "Open in Kioku" hands over a file URL, Share leaves a text; everything else is already a route. */
export function redirectSystemPath({ path }: { path: string }): string {
  if (path.startsWith('file://')) return `/import?uri=${encode(path)}`;
  if (/^(kioku:\/\/)?\/?expo-sharing\b/.test(path)) return `/add-card?text=${encode(takeSharedText())}`;
  return path;
}
