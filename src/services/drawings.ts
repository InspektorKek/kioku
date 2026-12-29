/** Where the drawings of kanji come from. They belong to SonnaKanji: the app only shows them from there, with its name. */
export const drawingUrl = (sign: string) => `https://www.sonnakanji.com/art/${fileOf(sign)}`;

const fileOf = (sign: string) => `${sign.codePointAt(0)!.toString(16)}.webp`;
const asAddress = (base64: string) => `data:image/webp;base64,${base64}`;

export interface DrawingCache {
  /** The picture in base64, or null when it is not on this device. */
  read(name: string): Promise<string | null>;
  /** Fails without a connection and when there is no such picture. */
  download(url: string, name: string): Promise<void>;
}

/** After a slow answer cards stop waiting for this long. The downloads go on. */
const BREAK = 60_000;
/** How long a card waits for its drawing. A slower one is there the next time. */
const PATIENCE = 2500;
/** A drawing that is not there is not asked for again for this long: many kanji of the WaniKani course have none. */
const MISS = 10 * 60_000;
const MISSES = 1000;
/** Only a picture that the site says does not exist (HTTP 404) is remembered; offline and slow are tried again. */
const isMissing = (error: unknown) => /\b404\b/.test(String((error as { message?: string } | null)?.message ?? error));

export function createDrawings(cache: DrawingCache, patience = PATIENCE) {
  const running = new Map<string, Promise<string | null>>();
  /** Signs whose download failed, until when. */
  const missing = new Map<string, number>();
  let slowUntil = 0;

  const load = async (sign: string): Promise<string | null> => {
    const name = fileOf(sign);
    try {
      await cache.download(drawingUrl(sign), name);
    } catch (error) {
      if (isMissing(error)) {
        // Evict the oldest sign only; clearing all would forget the other missing drawings too.
        if (missing.size >= MISSES) {
          const oldest = missing.keys().next().value;
          if (oldest !== undefined) missing.delete(oldest);
        }
        missing.set(sign, Date.now() + MISS);
      }
      throw error;
    }
    missing.delete(sign);
    return cache.read(name);
  };

  return {
    /** As a `data:` address, because a card's page has no access to the network. Null when there is no drawing in time. */
    async of(sign: string): Promise<string | null> {
      const saved = await cache.read(fileOf(sign)).catch(() => null);
      if (saved) return asAddress(saved);
      if ((missing.get(sign) ?? 0) > Date.now()) return null;
      let picture = running.get(sign);
      if (!picture) {
        picture = load(sign).catch(() => null).finally(() => running.delete(sign));
        running.set(sign, picture);
      }
      if (Date.now() < slowUntil) return null;
      let timer: ReturnType<typeof setTimeout> | undefined;
      const late = new Promise<null>((resolve) => {
        timer = setTimeout(() => {
          slowUntil = Date.now() + BREAK;
          resolve(null);
        }, patience);
      });
      const base64 = await Promise.race([picture, late]);
      clearTimeout(timer);
      return base64 && asAddress(base64);
    },
  };
}
