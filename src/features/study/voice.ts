export interface Voice {
  identifier: string;
  language: string;
  quality: string;
}

/** Voices that sound like a robot. iOS may pick one of them when it only knows the language. */
const ROBOTS = /eloquence|speech\.synthesis/i;

const isBetter = ({ identifier, quality }: Voice) => (/premium/i.test(identifier) ? 2 : quality === 'Enhanced' ? 1 : 0);

/** The most natural voice on this device, or undefined to let the system choose. */
export const bestVoice = (voices: readonly Voice[], language: string): string | undefined =>
  voices
    .filter((voice) => voice.language.replace('_', '-').toLowerCase() === language.toLowerCase() && !ROBOTS.test(voice.identifier))
    .sort((a, b) => isBetter(b) - isBetter(a))[0]?.identifier;
