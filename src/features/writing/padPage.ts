import { SIGN_SIZE } from '@/domain/strokeMatch';

/** The pad shows the stroke after this many wrong tries in a row. */
export const HELP_AFTER = 2;

/** The app's own page, without network. It draws; whether a stroke is right is decided by `isSameStroke`. */
export const PAD_PAGE = `<!doctype html>
<html><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, user-scalable=no">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'">
<style>
  :root { color-scheme: light dark; }
  html, body { margin: 0; height: 100%; overflow: hidden; background: transparent; }
  body { display: grid; place-items: center; -webkit-user-select: none; -webkit-tap-highlight-color: transparent; }
  svg { width: 100vmin; height: 100vmin; touch-action: none; }
  path, polyline { fill: none; stroke: -apple-system-label; stroke-width: 4; stroke-linecap: round; stroke-linejoin: round; }
  #grid path { stroke: -apple-system-separator; stroke-width: .5; stroke-dasharray: 2 2; }
  /* Opacity of the whole group: crossing strokes must not look darker. */
  #guide { opacity: .22; }
  #hint path { stroke: -apple-system-blue; }
  .drawn { stroke-dasharray: 1; animation: draw var(--time) linear both; }
  .wrong { stroke: -apple-system-red; opacity: 0; transition: opacity .4s; }
  @keyframes draw { from { stroke-dashoffset: 1; } to { stroke-dashoffset: 0; } }
</style></head><body>
<svg role="img" aria-label="Drawing area" viewBox="0 0 ${SIGN_SIZE} ${SIGN_SIZE}">
  <g id="grid"><path d="M1 1H108V108H1Z" style="stroke-dasharray:none"/><path d="M54.5 1V108M1 54.5H108"/></g>
  <g id="guide"></g><g id="done"></g><g id="hint"></g><g id="live"></g>
</svg>
<script>
  var svg = document.querySelector('svg'), byId = function (id) { return document.getElementById(id); };
  var strokes = [], next = 0, misses = 0, line = null, points = [], timers = [], playing = false;
  function send(message) { window.ReactNativeWebView.postMessage(JSON.stringify(message)); }
  function add(parent, d) {
    var path = document.createElementNS('http://www.w3.org/2000/svg', 'path');
    path.setAttribute('d', d); parent.appendChild(path); return path;
  }
  function clear() {
    timers.forEach(clearTimeout); timers = [];
    ['guide', 'done', 'hint', 'live'].forEach(function (id) { byId(id).textContent = ''; });
    next = 0; misses = 0; line = null; playing = false;
  }
  function animate(parent, d, delay) {
    var path = add(parent, d), time = 0.25 + path.getTotalLength() / 160;
    path.setAttribute('pathLength', 1); path.classList.add('drawn');
    path.style.setProperty('--time', time + 's'); path.style.animationDelay = delay + 's';
    // A round cap would show a dot before the stroke begins.
    path.style.visibility = 'hidden';
    timers.push(setTimeout(function () { path.style.visibility = ''; }, delay * 1000));
    return time;
  }
  // Called from the app.
  function start(paths, learn) {
    clear(); strokes = paths;
    if (!learn) return;
    paths.forEach(function (d) { add(byId('guide'), d); });
    var delay = 0.2;
    paths.forEach(function (d) { delay += animate(byId('hint'), d, delay) + 0.15; });
    playing = true;
    timers.push(setTimeout(stopPlaying, delay * 1000 + 500));
  }
  function stopPlaying() {
    playing = false; timers.forEach(clearTimeout); timers = [];
    byId('hint').textContent = ''; send({ type: 'played' });
  }
  function judge(right) {
    if (right) {
      add(byId('done'), strokes[next]); next++; misses = 0; byId('hint').textContent = '';
      send({ type: next === strokes.length ? 'finished' : 'right' });
    } else {
      misses++;
      if (misses >= ${HELP_AFTER}) { byId('hint').textContent = ''; animate(byId('hint'), strokes[next], 0); }
      send({ type: 'wrong' });
    }
    if (line) { var old = line; line = null; if (right) old.remove(); else { old.classList.add('wrong'); setTimeout(function () { old.remove(); }, 400); } }
  }
  function at(event) {
    var box = svg.getBoundingClientRect();
    return [(event.clientX - box.left) / box.width * ${SIGN_SIZE}, (event.clientY - box.top) / box.height * ${SIGN_SIZE}];
  }
  function draw() { line.setAttribute('points', points.map(function (p) { return p.join(','); }).join(' ')); }
  svg.addEventListener('pointerdown', function (event) {
    if (line || next >= strokes.length) return;
    // Whoever starts to draw has seen enough.
    if (playing) stopPlaying();
    svg.setPointerCapture(event.pointerId);
    points = [at(event)];
    line = document.createElementNS('http://www.w3.org/2000/svg', 'polyline');
    byId('live').appendChild(line); draw();
  });
  svg.addEventListener('pointermove', function (event) { if (line && event.buttons) { points.push(at(event)); draw(); } });
  function lift() {
    if (!line || !points.length) return;
    var path = add(byId('live'), strokes[next]), length = path.getTotalLength(), expected = [];
    for (var i = 0; i <= 24; i++) { var p = path.getPointAtLength(length * i / 24); expected.push([p.x, p.y]); }
    path.remove();
    var drawn = points; points = [];
    send({ type: 'stroke', drawn: drawn, expected: expected });
  }
  svg.addEventListener('pointerup', lift);
  svg.addEventListener('pointercancel', lift);
</script></body></html>`;

export type PadMessage =
  | { type: 'stroke'; drawn: [number, number][]; expected: [number, number][] }
  | { type: 'played' | 'right' | 'wrong' | 'finished' };
