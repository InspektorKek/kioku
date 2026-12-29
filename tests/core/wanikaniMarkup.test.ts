import { convert, inlineSvg } from '../../scripts/wanikaniMarkup.mjs';

/** WaniKani's text and drawings as the course shows them, on fixtures: the dataset is not needed. */
describe('WaniKani text as card HTML', () => {
  it('turns its own markup into bold text and keeps the rest', () => {
    expect(convert('<radical>x</radical>')).toBe('<b>x</b>');
    expect(convert('<kanji>大</kanji> and <vocabulary>ground</vocabulary>')).toBe('<b>大</b> and <b>ground</b>');
    expect(convert('<reading>pa</reading>, <em>not</em> <i>this</i> <ja>電波</ja>')).toBe('<b>pa</b>, <em>not</em> <i>this</i> <span lang="ja">電波</span>');
    expect(convert('One line.\n\n\n\nA second paragraph.')).toBe('One line.\n\nA second paragraph.');
  });

  it('follows the typos of the dataset', () => {
    expect(convert('<vocabuarly>x</vocabuarly><erading>y</erading>')).toBe('<b>x</b><b>y</b>');
    // A closing tag with a stray bracket still closes its tag.
    expect(convert('</reading<')).toBe('</b>');
    expect(convert('</reading')).toBe('</b>');
    expect(convert('a</vocabulary.')).toBe('a</b>.');
  });

  it('keeps the text of a link and drops its address', () => {
    expect(convert('<a href="https://www.wanikani.com" target="_blank">t</a>')).toBe('t');
  });

  it('escapes anything that is not its own markup', () => {
    expect(convert('<script>alert(1)</script>')).toBe('&lt;script&gt;alert(1)&lt;/script&gt;');
    expect(convert('<br>')).toBe('&lt;br&gt;');
    expect(convert('1 < 2')).toBe('1 &lt; 2');
  });

  it('reads an entity of the dataset once, so that AT&amp;T shows as AT&T', () => {
    expect(convert('AT&amp;T')).toBe('AT&amp;T');
    expect(convert('everyone &gt; you')).toBe('everyone &gt; you');
    expect(convert('&lt;3')).toBe('&lt;3');
    // A quote or an apostrophe needs no entity in the text of a card.
    expect(convert('&quot;dry&quot; and &#39;thing&#39;')).toBe(`"dry" and 'thing'`);
    // Only those five entities are decoded: any other entity is not in the dataset and shows literally.
    expect(convert('&nbsp;&mdash;')).toBe('&amp;nbsp;&amp;mdash;');
    // A raw & of the dataset is escaped, not taken for an entity: 乾かす is drying this %&$# thing.
    expect(convert('drying this %&$# thing')).toBe('drying this %&amp;$# thing');
    expect(convert('乾かす')).toBe('乾かす');
  });
});

describe('an svg of the dataset as a drawing of a card', () => {
  const svg = (body: string) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 10 10">${body}</svg>`;

  it('drops the xml declaration and takes the text colour of the card', () => {
    const raw = '<?xml version="1.0" encoding="UTF-8"?>\n' + svg('<path fill="var(--color-text, #000)" d="M0 0"/>');
    expect(inlineSvg(raw, 'A drawing', 7)).toBe(svg('<path fill="currentColor" d="M0 0"/>'));
  });

  it('rejects anything that could act on the page', () => {
    const unsafe = [
      '<script>alert(1)</script>',
      '<foreignObject><div>x</div></foreignObject>',
      '<a href="https://example.com">x</a>',
      '<path onload="alert(1)" d="M0 0"/>',
      '<path fill="javascript:alert(1)" d="M0 0"/>',
      // A slash before an attribute is a separator to the HTML inline-SVG tokenizer: this is an onclick.
      '<rect/onclick="alert(1)"/>',
      // Character references spell the scheme and the tag in a way a pattern match never sees.
      '<a/href="&#106;avascript:alert(1)">x</a>',
      '<use href="&#x6a;avascript:alert(1)"/>',
      '<style>@import url(https://evil.example/x.css)</style>',
      '<path style="fill:url(https://evil.example/x.svg)"/>',
      // CSS reads url() in any case, in a style element or in a presentation attribute.
      '<style>.a{fill:URL(https://evil.example/x.svg)}</style>',
      '<style>@font-face{src:URL(https://evil.example/f.woff)}</style>',
      '<path fill="URL(https://evil.example/x.svg)" d="M0 0"/>',
      // CSS escapes and comments can spell url() without the word url( appearing.
      '<path style="fill:\\75 rl(https://evil.example/x.svg)"/>',
      '<path style="fill:\\000075rl(https://evil.example/x.svg)"/>',
      '<path style="fill:url/**/(https://evil.example/x.svg)"/>',
      '<path id="x&#106;" d="M0 0"/>',
    ];
    for (const body of unsafe) expect(() => inlineSvg(svg(body), 'A drawing', 1)).toThrow(/A drawing \(1\)/);
    expect(() => inlineSvg('<div>x</div>', 'A drawing', 1)).toThrow(/not one svg/);
    expect(() => inlineSvg(svg('<path d="M0 0"/>') + '<svg></svg>', 'A drawing', 1)).toThrow(/not one svg/);
  });

  it('rejects a selector that is not an id or a class of the drawing', () => {
    const bad = ['*{display:none}', 'div{display:none}', '[id="root"]{display:none}', '.a:hover{fill:red}', 'svg path{fill:red}', '@font-face{src:local(x)}'];
    for (const css of bad) expect(() => inlineSvg(svg(`<style>${css}</style>`), 'A drawing', 1)).toThrow(/A drawing \(1\)/);
    // Even an id or class the drawing does not define is prefixed, so it can never match the page around the card.
    const out = inlineSvg(svg('<style>#root{display:none} .x{fill:red}</style><path d="M0 0"/>'), 'A drawing', 3);
    expect(out).toContain('#wk3-root{display:none}');
    expect(out).toContain('.wk3-x{fill:red}');
  });

  it('renames a local clip reference whatever the case of url', () => {
    const raw = svg('<defs><clipPath id="x"><path d="M0 0"/></clipPath></defs><path fill="URL(#x)" style="clip-path:URL(#x)" d="M0 0"/>');
    const out = inlineSvg(raw, 'A drawing', 4);
    expect(out).toContain('fill="URL(#wk4-x)"');
    expect(out).toContain('style="clip-path:URL(#wk4-x)"');
  });

  it('renames a spaced or quoted url reference the same way it checks it', () => {
    const raw =
      '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 10 10">' +
      '<defs><clipPath id="x"><path d="M0 0"/></clipPath></defs>' +
      `<path fill="url( '#x' )" style="clip-path: url( #x )" d="M0 0"/>` +
      `<path fill='url("#x")' style='mask: url( "#x" )' d="M0 0"/>` +
      '</svg>';
    const out = inlineSvg(raw, 'A drawing', 4);
    expect(out).toContain(`fill="url( '#wk4-x' )"`);
    expect(out).toContain('style="clip-path: url( #wk4-x )"');
    expect(out).toContain(`fill='url("#wk4-x")'`);
    expect(out).toContain(`style='mask: url( "#wk4-x" )'`);
    // A url() to an id the drawing does not define is refused, in an attribute or in its style.
    for (const body of ['<path fill="url(#card)" d="M0 0"/>', '<style>.a{clip-path:url(#card)}</style>']) {
      expect(() => inlineSvg(svg(body), 'A drawing', 1)).toThrow(/A drawing \(1\)/);
    }
  });

  it('rejects leading-hyphen selector names and nested rules that bypass the selector check', () => {
    const bad = [
      '#-x{display:none}',
      '.-x{fill:red}',
      '.a.-b{fill:red}',
      '.a{ .b{fill:red} }',
      '.a{ #card{display:none} }',
      '.a{ *{display:none} }',
      '.a{ :root{display:none} }',
      '.a{ [id=card]{display:none} }',
      '.a{ content: "{"; .b{fill:red} }',
      '@media screen { .a{ #card{display:none} } }',
    ];
    for (const css of bad) expect(() => inlineSvg(svg(`<style>${css}</style>`), 'A drawing', 1)).toThrow(/A drawing \(1\)/);
    // An underscore name and a plain rule still pass.
    expect(inlineSvg(svg('<style>#_x{fill:red}</style>'), 'A drawing', 2)).toContain('#wk2-_x{fill:red}');
    // A brace inside a quoted string is text, not a nested rule.
    expect(inlineSvg(svg('<style>.a{ content: "{" }</style>'), 'A drawing', 1)).toBe(svg('<style>.wk1-a{ content: "{" }</style>'));
    expect(inlineSvg(svg(`<style>.a{ content: '}' }</style>`), 'A drawing', 1)).toBe(svg(`<style>.wk1-a{ content: '}' }</style>`));
  });

  it('rejects CSS image functions and quoted remote addresses', () => {
    const bad = [
      `<path style="mask-image:image-set('https://evil.example/x.png' 1x)" d="M0 0"/>`,
      `<path style="mask-image:-webkit-image-set('https://evil.example/x.png' 1x)" d="M0 0"/>`,
      '<style>.a{background-image:image-set("https://evil.example/x.png" 1x)}</style>',
      '<style>.a{background-image:-webkit-image-set("https://evil.example/x.png" 1x)}</style>',
      `<style>.a{background-image:image-set('x.png' 1x)}</style>`,
      '<path style="-webkit-mask-image:-webkit-image-set(\'x.png\' 1x)" d="M0 0"/>',
      '<style>.a{content:"https://evil.example/x"}</style>',
      '<style>.a{background-image:url("//evil.example/x.png")}</style>',
    ];
    for (const body of bad) expect(() => inlineSvg(svg(body), 'A drawing', 1)).toThrow(/A drawing \(1\)/);
  });

  it('scopes only selectors: colours, strings, url(...) and id names stay as they are', () => {
    const raw = svg(
      '<defs><clipPath id="x"><path d="M0 0"/></clipPath></defs>' +
        '<style>.a { content: ".b"; fill: #fff; } #fff { fill: #fff; } #x { fill: #231f20; }</style>' +
        '<g id="fff" class="a"><path d="M0 0" style="clip-path:url(#x)"/></g>',
    );
    const out = inlineSvg(raw, 'A drawing', 4);
    // Even with an id named fff, a hex colour stays a colour: only the selector is renamed.
    expect(out).toContain('.wk4-a { content: ".b"; fill: #fff; }');
    expect(out).toContain('#wk4-fff { fill: #fff; }');
    expect(out).toContain('#wk4-x { fill: #231f20; }');
    expect(out).toContain('id="wk4-fff" class="wk4-a"');
    expect(out).toContain('style="clip-path:url(#wk4-x)"');
  });

  it('renames every id, class and animation to the subject it belongs to', () => {
    const raw = svg(
      '<style>#highlight, .animate .fade-in { animation: 8s linear infinite fade-in; } @keyframes fade-in { 0% { opacity: 0; } } .cls-1 { fill: #0af; } #x { fill: #231f20; }</style>' +
        '<g id="highlight"><path id="x" class="cls-1 fade-in"/></g>',
    );
    const out = inlineSvg(raw, 'A drawing', 4);
    expect(out).toContain('#wk4-highlight, .wk4-animate .wk4-fade-in { animation: 8s linear infinite wk4-fade-in; }');
    expect(out).toContain('@keyframes wk4-fade-in');
    // A hex colour stays a colour: only the ids of the drawing are renamed.
    expect(out).toContain('.wk4-cls-1 { fill: #0af; }');
    expect(out).toContain('#wk4-x { fill: #231f20; }');
    expect(out).toContain('<g id="wk4-highlight"><path id="wk4-x" class="wk4-cls-1 wk4-fade-in"/></g>');
  });
});
