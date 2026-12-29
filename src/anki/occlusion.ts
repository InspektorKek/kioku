/**
 * Anki's Image Occlusion: the masks over a picture are cloze deletions that hold shapes instead of text, for example
 * `{{c1::image-occlusion:rect:left=.1:top=.2:width=.3:height=.4:oi=1}}`. Anki draws them with a script. Here they become
 * plain HTML over the picture, because the scripts of a deck do not run. Positions are shares of the picture's size.
 */
const SHAPE = 'image-occlusion:';
export const isShape = (text: string) => text.startsWith(SHAPE);

const DELETION = /\{\{c([\d,]+)::image-occlusion:([\s\S]*?)\}\}/g;
const CANVAS = /<canvas\b[^>]*\bid=["']?image-occlusion-canvas\b[^>]*>(?:\s*<\/canvas>)?/i;
const TOGGLE = /<button\b[^>]*\bid=["']?toggle\b[^>]*>([\s\S]*?)<\/button>/i;

/** Draws the masks of card `ord` in place of the canvas of Anki's template. Other templates stay as they are. */
export function drawMasks(html: string, values: readonly string[], ord: number, side: 'front' | 'back'): string {
  if (!CANVAS.test(html)) return html;
  const shapes = values.flatMap((value) => [...value.matchAll(DELETION)]).map(([, numbers, shape]) => {
    const isAsked = numbers.split(',').map(Number).includes(ord + 1);
    return draw(shape, isAsked ? (side === 'front' ? 'asked' : 'answer') : 'other');
  });
  return html
    .replace(CANVAS, () => `<div id="image-occlusion-canvas">${shapes.join('')}</div>`)
    // Opened, it hides the other masks: the page's style does that.
    .replace(TOGGLE, () => (shapes.some((shape) => shape.includes('mask other')) ? '<details class="masks"><summary>Toggle Masks</summary></details>' : ''));
}

function draw(shape: string, role: 'asked' | 'answer' | 'other'): string {
  // A colon inside a text is written as `\:`.
  const [kind, ...parts] = shape.split(/(?<!\\):/);
  const values = new Map(parts.map((part) => [part.slice(0, part.indexOf('=')), part.slice(part.indexOf('=') + 1)]));
  const share = (name: string) => percent(values.get(name));
  const at = `left:${share('left')};top:${share('top')}`;
  if (kind === 'text') return `<div class="note" style="${at}">${escape((values.get('text') ?? '').replaceAll('\\:', ':'))}</div>`;
  // Without `oi` only the asked place is covered.
  if (role === 'other' && values.get('oi') !== '1') return '';
  const angle = Number(values.get('angle'));
  const turn = angle ? `;transform:rotate(${angle}deg)` : '';
  switch (kind) {
    case 'rect':
      return `<div class="mask ${role}" style="${at};width:${share('width')};height:${share('height')}${turn}"></div>`;
    case 'ellipse':
      return `<div class="mask ${role} round" style="${at};width:${percent(values.get('rx'), 2)};height:${percent(values.get('ry'), 2)}${turn}"></div>`;
    case 'polygon': {
      const points = (values.get('points') ?? '').split(/\s+/).map((point) => point.split(',').map(Number));
      const valid = points.filter((point) => point.length === 2 && point.every(Number.isFinite));
      return `<svg class="mask ${role}" viewBox="0 0 1 1" preserveAspectRatio="none"><polygon points="${valid.join(' ')}"/></svg>`;
    }
    default:
      return '';
  }
}

function percent(value: string | undefined, times = 1): string {
  const share = Number(value);
  return `${Number.isFinite(share) ? Number((share * times * 100).toFixed(3)) : 0}%`;
}

const escape = (text: string) => text.replace(/&(?!\w+;)/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
