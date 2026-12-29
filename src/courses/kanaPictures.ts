import { HIRAGANA, KATAKANA } from './kanaTable';

let hints: Map<string, string> | undefined;
const hintOf = (sign: string) =>
  (hints ??= new Map([...HIRAGANA, ...KATAKANA].flatMap((table) => table.split('\n')).map((line) => [line.slice(0, line.indexOf(' ')), line.split(' ').slice(2).join(' ')]))).get(sign);

const HINT = /<div class="hint">.*?<\/div>/s;
/** On white paper in dark mode too: the drawing is black. */
const STYLE = 'max-width:100%;max-height:170px;box-sizing:border-box;padding:12px;border-radius:16px;background:#fff';

/**
 * The back of a kana card with a picture above its hint. The hint comes from the table and not from the card:
 * a course that was added by an older version has hints that do not match the pictures.
 */
export function withKanaPicture(back: string, sign: string, picture: { width: number; height: number; png: string } | undefined): string {
  const hint = hintOf(sign);
  if (!picture || !hint) return back;
  const image = `<img alt="" width="${Math.round(picture.width / 2)}" height="${Math.round(picture.height / 2)}" style="${STYLE};width:auto;height:auto;margin-top:12px" src="data:image/png;base64,${picture.png}">`;
  return back.replace(HINT, () => `${image}<div class="hint">${hint}</div>`);
}
