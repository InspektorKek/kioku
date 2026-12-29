/** Stroke paths from KanjiVG, made by scripts/make_strokes.py. Loaded on first use: the file is large. */
let paths: Record<string, string> | undefined;
 
const load = () => (paths ??= require('./strokes.json') as Record<string, string>);

/** SVG paths of the sign's strokes in writing order. */
export const strokesOf = (sign: string): string[] => load()[sign]?.split('|') ?? [];

const MAX_SIGNS = 8;

/** The different signs of a text that can be written, in their order. */
export const writableSigns = (text: string): string[] =>
  [...new Set(text)].filter((sign) => /[\u3041-\u30fc\u3400-\u9fff]/.test(sign) && load()[sign]).slice(0, MAX_SIGNS);
