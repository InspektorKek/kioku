import { isSafeFileName } from '@/anki/package';
import { plainText, renderCard } from '@/anki/render';

const render = (front: string, back: string, fields: Record<string, string>, isCloze = false, ord = 0) =>
  renderCard(
    { isCloze, fields: Object.keys(fields), templates: [{ ord: 0, name: 'Card', front, back }] },
    Object.values(fields),
    ord,
  );

it('shows a section only when its field has content', () => {
  const template = '{{#A}}has A{{/A}}{{^A}}no A{{/A}}';
  expect(render(template, '', { A: 'x' }).front.html).toBe('has A');
  expect(render(template, '', { A: '<br> &nbsp;' }).front.html).toBe('no A');
  expect(render(template, '', { A: '<img src="a.png">' }).front.html).toBe('has A');
});

it('supports nested sections', () => {
  const template = '{{#A}}a{{#B}}b{{/B}}{{/A}}';
  expect(render(template, '', { A: '1', B: '1' }).front.html).toBe('ab');
  expect(render(template, '', { A: '1', B: '' }).front.html).toBe('a');
});

it('does not replay the audio of the front on the back', () => {
  const card = render('{{A}}[sound:front.mp3]', '{{FrontSide}}[sound:back.mp3]', { A: '犬' });
  expect(card.front.sounds).toEqual(['front.mp3']);
  expect(card.back).toEqual({ html: '犬', sounds: ['back.mp3'], spoken: [] });
});

it('renders cloze deletions for the asked card only', () => {
  const text = '{{c1::私::I}}は{{c2::学生}}です';
  const second = render('{{cloze:Text}}', '{{cloze:Text}}', { Text: text }, true, 1);
  expect(second.front.html).toBe('私は<span class="cloze">[...]</span>です');
  expect(second.back.html).toBe('私は<span class="cloze">学生</span>です');
  const first = render('{{cloze:Text}}', '', { Text: text }, true, 0);
  expect(first.front.html).toContain('[I]');
});

it('renders nested cloze deletions without leaking the answer', () => {
  const text = '{{c1::a {{c2::b}} c}}';
  const card = (ord: number) => render('{{cloze:Text}}', '{{cloze:Text}}', { Text: text }, true, ord);
  expect(card(0).front.html).toBe('<span class="cloze">[...]</span>');
  expect(card(0).back.html).toBe('<span class="cloze">a b c</span>');
  expect(card(1).front.html).toBe('a <span class="cloze">[...]</span> c');
  expect(plainText(text)).toBe('a b c');
});

it('leaves an unknown field empty instead of failing', () => {
  expect(render('[{{Missing}}]', '', { A: '1' }).front.html).toBe('[]');
});

it('extracts readable text', () => {
  expect(plainText('<b>食べる</b><br>to&nbsp;eat &amp; drink[sound:a.mp3]')).toBe('食べる to eat & drink');
});

it('rejects media names that could escape the media folder', () => {
  expect(['../a.png', 'a/b.png', 'a\\b.png', '.hidden', ''].some(isSafeFileName)).toBe(false);
  expect(['図.png', 'a b.mp3', '_font.woff2'].every(isSafeFileName)).toBe(true);
});
