import { acceptedAnswers } from '@/anki/answers';
import { drawMasks } from '@/anki/occlusion';
import { plainText, renderCard } from '@/anki/render';
import { createDeckRepository } from '@/data/deckRepository';
import { createNoteRepository } from '@/data/noteRepository';
import { createStudyRepository } from '@/data/studyRepository';
import { CARD_PAGE } from '@/features/study/cardDocument';
import { prepareImport } from '@/features/import/deckImporter';

import { fixture, memoryMedia } from '../support/fixtures';
import { createTestDatabase, withNodeCollection } from '../support/nodeDatabase';

async function imported(keepProgress = true) {
  const db = await createTestDatabase();
  const notes = createNoteRepository(db);
  const load = async (keep = keepProgress) =>
    (await prepareImport(fixture('occlusion'), { notes, media: memoryMedia(), withCollection: withNodeCollection })).run({ keepProgress: keep }, () => {});
  await load();
  const [deck] = await createDeckRepository(db).tree(Date.now());
  return { db, notes, load, scope: deck.scopeIds, study: createStudyRepository(db) };
}

const masks = (html: string) => [...html.matchAll(/class="mask (\w+)( round)?"/g)].map(([, role, round = '']) => role + round);

describe('Image Occlusion from Anki', () => {
  it('covers all places, or only the asked one, and shows the asked one with the answer', async () => {
    const { notes, study, scope } = await imported();
    const cards = await notes.search(scope, 'hide', 9);
    expect(cards.map((card) => card.title)).toEqual(['Hide all', 'Hide all', 'Hide all', 'Hide one', 'Hide one', 'Hide one']);
    const sides = await Promise.all(cards.map(async ({ id }) => {
      const card = (await study.card(id))!;
      const { front, back } = renderCard(card.notetype, card.fields, card.ord);
      for (const html of [front.html, back.html]) {
        expect(html).toContain('<img src="quarters.png">');
        expect(html).not.toMatch(/image-occlusion:|<canvas/);
      }
      expect(back.html.includes('Toggle Masks')).toBe(card.fields.join('').includes('Hide all'));
      expect(acceptedAnswers(card.notetype, card.fields, card.ord)).toEqual([]);
      return [card.ord, masks(front.html), masks(back.html)];
    }));
    expect(sides).toEqual(expect.arrayContaining([
      [0, ['asked', 'other round', 'other'], ['answer', 'other round', 'other']],
      [1, ['other', 'asked round', 'other'], ['other', 'answer round', 'other']],
      [2, ['other', 'other round', 'asked'], ['other', 'other round', 'answer']],
      [0, ['asked'], ['answer']], [1, ['asked round'], ['answer round']], [2, ['asked'], ['answer']],
    ]));
  });

  it('places shapes by their share of the picture', () => {
    const canvas = '<canvas id="image-occlusion-canvas"></canvas>';
    const draw = (shape: string) => drawMasks(canvas, [`{{c1::image-occlusion:${shape}}}`], 0, 'front');
    expect(draw('rect:left=.05:top=.1:width=.4:height=.25:angle=30')).toContain('left:5%;top:10%;width:40%;height:25%;transform:rotate(30deg)');
    expect(draw('ellipse:left=.5:top=0:rx=.2:ry=.1')).toContain('left:50%;top:0%;width:40%;height:20%');
    expect(draw('polygon:points=.1,.6 .4,.6 .25,.95')).toContain('points="0.1,0.6 0.4,0.6 0.25,0.95"');
    expect(draw('text:left=.1:top=.1:text=a\\:<b>')).toContain('>a:&lt;b&gt;</div>');
  });

  it('survives damaged shapes and lets nothing out of the attributes', () => {
    const canvas = '<canvas id="image-occlusion-canvas"></canvas>';
    const html = drawMasks(canvas, ['{{c1::image-occlusion:rect:left="><script>:top=x}}{{c1::image-occlusion:polygon:points="onload=x 1,2}}{{c1::image-occlusion:star}}'], 0, 'front');
    expect(html).not.toMatch(/script|onload|NaN/);
  });

  it('reveals the place when the back repeats the front', () => {
    const type = { isCloze: true, fields: ['A'], templates: [{ ord: 0, name: '', front: '<canvas id="image-occlusion-canvas"></canvas>', back: '{{FrontSide}}' }] };
    const { front, back } = renderCard(type, ['{{c1::image-occlusion:rect:left=.1:top=.1:width=.1:height=.1}}'], 0);
    expect([masks(front.html), masks(back.html)]).toEqual([['asked'], ['answer']]);
  });

  it('keeps the style of the masks away from other decks', () => {
    // Class names that decks use too.
    const page = CARD_PAGE.split('\n').filter((line) => /\.(asked|other|answer|note|round)\b/.test(line));
    expect(page.length).toBeGreaterThan(0);
    expect(page.filter((line) => !line.includes('#image-occlusion-canvas > '))).toEqual([]);
  });

  it('leaves text cloze cards alone', () => {
    expect(plainText('{{c1::image-occlusion:rect:left=.1}} 私は{{c1::学生}}')).toBe('私は学生');
  });
});

describe('tags and flags from Anki', () => {
  it('finds cards by a whole tag and shows it in a template', async () => {
    const { notes, study, scope } = await imported();
    expect((await notes.tags(scope)).sort((a, b) => a.localeCompare(b))).toEqual(['animal', 'JLPT::N5', 'level::one', 'shapes']);
    expect(await notes.search(scope, '', 9, 'shapes')).toHaveLength(6);
    expect((await notes.search(scope, '', 9, 'JLPT::N5')).map((card) => card.title)).toEqual(['犬']);
    expect(await notes.search(scope, '', 9, 'JLPT')).toHaveLength(1);
    expect(await notes.search(scope, '', 9, 'JLP')).toEqual([]);
    expect(await notes.search(scope, '', 9, 'N5')).toEqual([]);
    expect(await notes.search(scope, 'n5', 9)).toHaveLength(1);
    const card = (await study.card((await notes.search(scope, '犬', 1))[0].id))!;
    const type = { isCloze: false, fields: ['A'], templates: [{ ord: 0, name: 'One', front: '{{Tags}}|{{Deck}}|{{Subdeck}}|{{Card}}|{{Type}}{{#Tags}}!{{/Tags}}', back: '' }] };
    expect(renderCard(type, [''], 0, { tags: card.tags, deck: 'A::B', notetype: card.notetype.name }).front.html).toBe('animal JLPT::N5|A::B|B|One|Basic!');
  });

  it('takes over a flag once, and only with the progress', async () => {
    const { notes, study, scope, load } = await imported();
    const flagged = async () => (await notes.search(scope, '', 9)).filter((card) => card.flagged).map((card) => card.title);
    expect(await flagged()).toEqual(['犬']);
    const [{ id }] = await notes.search(scope, '犬', 1);
    await study.setFlagged(id, false);
    await load();
    expect(await flagged()).toEqual([]);
    const fresh = await imported(false);
    expect((await fresh.notes.search(fresh.scope, '', 9)).some((card) => card.flagged)).toBe(false);
    // Later with the progress: nothing was marked here yet.
    await fresh.load(true);
    expect((await fresh.notes.search(fresh.scope, '犬', 1))[0].flagged).toBe(1);
  });
});
