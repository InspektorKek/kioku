/** Pictures that hide a kana, made by scripts/make_kana_pictures.py. Loaded on first use: the file is large. */
interface KanaPicture {
  width: number;
  height: number;
  /** Base64. */
  png: string;
}
let pictures: Record<string, KanaPicture> | undefined;

const load = () => (pictures ??= require('./kanaPictures.json') as Record<string, KanaPicture>);

/** A sign with two marks or a circle has the picture of the sign without them. */
export const kanaPicture = (sign: string): KanaPicture | undefined => ([...sign].length === 1 ? load()[sign.normalize('NFD')[0]] : undefined);
