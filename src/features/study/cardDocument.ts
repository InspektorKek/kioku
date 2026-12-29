import type { RenderedSide } from '@/anki/render';

/**
 * The page every card is shown in. A deck is untrusted: the policy blocks its scripts and all network
 * access, and leaves only images and fonts from the deck's own folder.
 */
export const CARD_PAGE = `<!doctype html>
<html><head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; img-src file: data:; font-src file: data:; media-src data:; style-src 'unsafe-inline'">
<style>
  :root { color-scheme: light dark; }
  body { margin: 0; min-height: 100vh; display: grid; align-content: safe center; overflow-wrap: anywhere; -webkit-user-select: none; }
  /* :where() has no specificity, so any style of the deck wins. */
  :where(#card) { padding: 20px; font: 20px -apple-system; text-align: center; }
  img { max-width: 100%; height: auto; }
  hr { border: 0; border-top: 1px solid color-mix(in srgb, currentColor 25%, transparent); margin: 20px 0; }
</style>
<style id="deck"></style>
<style>
  #card { background: transparent !important; }
  .nightMode#card { color: white; }
  /* As wide as the picture, so that the masks lie on it. */
  #image-occlusion-container { position: relative; width: fit-content; margin: 12px auto; }
  /* The deck must not resize the picture apart from its masks. */
  #image-occlusion-container img { display: block; max-width: 100% !important; max-height: none !important; width: auto !important; height: auto !important; margin: 0 !important; }
  #image-occlusion-container br { display: none; }
  #image-occlusion-canvas { position: absolute; inset: 0; overflow: hidden; }
  #image-occlusion-canvas > * { position: absolute; box-sizing: border-box; transform-origin: 0 0; }
  #image-occlusion-canvas > svg { inset: 0; width: 100%; height: 100%; stroke: #212121; }
  #image-occlusion-canvas polygon { vector-effect: non-scaling-stroke; }
  #image-occlusion-canvas > div.asked { background: var(--active-shape-color, #ff8e8e); border: solid var(--active-shape-border, 1px #212121); }
  #image-occlusion-canvas > div.other { background: var(--inactive-shape-color, #ffeba2); border: solid var(--inactive-shape-border, 1px #212121); }
  #image-occlusion-canvas > div.answer { background: var(--highlight-shape-color, #ff8e8e00); border: solid var(--highlight-shape-border, 1px #ff8e8e); }
  #image-occlusion-canvas > svg.asked { fill: var(--active-shape-color, #ff8e8e); }
  #image-occlusion-canvas > svg.other { fill: var(--inactive-shape-color, #ffeba2); }
  #image-occlusion-canvas > svg.answer { fill: var(--highlight-shape-color, #ff8e8e00); stroke: #ff8e8e; }
  #image-occlusion-canvas > .round { border-radius: 50%; }
  #image-occlusion-canvas > .note { color: #212121; background: #fffc; padding: 0 4px; }
  #card:has(details.masks[open]) #image-occlusion-canvas > .other { display: none; }
  details.masks > summary { padding: 12px; color: -apple-system-blue; }
  .cloze { font-weight: bold; color: -apple-system-blue; }
  #rating {
    all: initial; position: fixed; top: 16px; padding: 10px 18px; border-radius: 14px; opacity: 0; pointer-events: none;
    font: 600 20px -apple-system; color: -apple-system-label;
  }
</style>
</head><body><div id="card" class="card"></div><div id="rating" aria-hidden="true"></div></body></html>`;

/** Sounds that only WebKit can play, as a `data:` address: it refuses these formats from a file. The page reports `sound:<id>:<1 or 0>` at the end. */
export function playSoundScript(address: string, id: number): string {
  return `
    window.kiokuSound = new Audio('${address}');
    (function (sound) {
      var done = false;
      function report(played) { if (!done) { done = true; window.ReactNativeWebView.postMessage('sound:${id}:' + played); } }
      sound.onended = function () { report(1); };
      sound.onerror = function () { report(0); };
      sound.play().catch(function () { if (window.kiokuSound === sound) report(0); });
    })(window.kiokuSound);
    true;`;
}

export const STOP_SOUND_SCRIPT = `if (window.kiokuSound) { window.kiokuSound.pause(); window.kiokuSound = null; } true;`;

/** What a swipe to each side says while the finger moves. */
export interface SwipeLabels {
  left: string;
  right: string;
}

/**
 * Reports taps, and swipes across a card that waits for a rating: `tap`, `swipe:left`, `swipe:right`. The card follows
 * the finger inside the page, without a round trip to native code. Scrolling, and content that scrolls sideways, keep working.
 */
export const GESTURES_SCRIPT = `(function () {
  var card = document.getElementById('card'), rating = document.getElementById('rating');
  var start = null, move = 0;
  function send(message) { window.ReactNativeWebView.postMessage(message); }
  function draw(x, animated) {
    card.style.transition = rating.style.transition = animated ? 'transform .2s ease-out, opacity .2s ease-out' : 'none';
    card.style.transform = x ? 'translateX(' + x + 'px) rotate(' + x / 40 + 'deg)' : '';
    rating.style.opacity = x ? Math.min(1, Math.abs(x) / limit()) : 0;
  }
  function limit() { return Math.min(110, window.innerWidth * 0.28); }
  function scrollsSideways(element) {
    for (; element; element = element.parentElement) if (element.scrollWidth > element.clientWidth + 1 && getComputedStyle(element).display !== 'inline') return true;
    return false;
  }
  function cancel() { if (start) { start = null; draw(0, true); } }
  window.kiokuResetSwipe = function () { start = null; draw(0, false); card.style.opacity = ''; };
  document.addEventListener('click', function (event) { if (!event.target.closest('summary, a')) send('tap'); });
  document.addEventListener('touchstart', function (event) {
    if (event.touches.length > 1) return cancel();
    if (!window.kiokuSwipe || scrollsSideways(event.target)) return;
    var touch = event.touches[0];
    start = { x: touch.clientX, y: touch.clientY, at: event.timeStamp, sideways: null };
    move = 0;
  }, { passive: true });
  document.addEventListener('touchmove', function (event) {
    if (!start) return;
    var x = event.touches[0].clientX - start.x, y = event.touches[0].clientY - start.y;
    if (start.sideways === null) start.sideways = Math.abs(x) > Math.abs(y);
    if (!start.sideways) { start = null; return; }
    event.preventDefault();
    move = x;
    rating.textContent = x > 0 ? window.kiokuSwipe.right : window.kiokuSwipe.left;
    rating.style.background = 'color-mix(in srgb, ' + (x > 0 ? '-apple-system-green' : '-apple-system-red') + ' 25%, Canvas)';
    rating.style.left = x > 0 ? '16px' : 'auto';
    rating.style.right = x > 0 ? 'auto' : '16px';
    draw(x, false);
  }, { passive: false });
  document.addEventListener('touchend', function (event) {
    if (!start || !start.sideways) { start = null; return; }
    var quick = Math.abs(move) > 50 && Math.abs(move) / (event.timeStamp - start.at) > 0.5;
    if (Math.abs(move) < limit() && !quick) return cancel();
    var labels = window.kiokuSwipe;
    start = null;
    window.kiokuSwipe = null;
    draw(move > 0 ? window.innerWidth : -window.innerWidth, true);
    card.style.opacity = 0;
    send(move > 0 ? 'swipe:right' : 'swipe:left');
    // The next card clears this. When the answer could not be saved, the same card comes back.
    window.kiokuReturn = setTimeout(function () { window.kiokuResetSwipe(); window.kiokuSwipe = labels; }, 1500);
  });
  document.addEventListener('touchcancel', cancel);
})(); true;`;

/** Runs from native code, which the page's policy does not restrict. */
export function showSideScript(side: RenderedSide, look: { css: string; dark: boolean; fontScale: number; swipe: SwipeLabels | null }): string {
  const value = (text: string) => JSON.stringify(text).replaceAll('\u2028', '\\u2028').replaceAll('\u2029', '\\u2029');
  return `
    document.getElementById('deck').textContent = ${value(look.css)};
    document.documentElement.style.webkitTextSizeAdjust = '${Math.round(look.fontScale * 100)}%';
    document.documentElement.className = document.body.className = '${look.dark ? 'nightMode night_mode' : ''}';
    var card = document.getElementById('card');
    card.className = 'card${look.dark ? ' nightMode night_mode' : ''}';
    card.innerHTML = ${value(side.html)};
    window.scrollTo(0, 0);
    clearTimeout(window.kiokuReturn);
    window.kiokuResetSwipe();
    window.kiokuSwipe = ${JSON.stringify(look.swipe)};
    true;`;
}
