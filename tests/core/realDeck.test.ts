import fs from 'node:fs';

import { acceptedAnswers, spokenText } from '@/anki/answers';
import { renderCard } from '@/anki/render';
import { createNoteRepository } from '@/data/noteRepository';
import { prepareImport } from '@/features/import/deckImporter';

import { bytesSource, memoryMedia } from '../support/fixtures';
import { createTestDatabase, withNodeCollection } from '../support/nodeDatabase';

/** Checks a downloaded deck: KIOKU_DECK=path npx jest realDeck. Skipped in normal runs. */
const file = process.env.KIOKU_DECK;
(file ? it : it.skip)(
  'imports and renders every card of a real deck',
  async () => {
    const db = await createTestDatabase();
    const media = memoryMedia();
    const started = Date.now();
    const prepared = await prepareImport(bytesSource(new Uint8Array(fs.readFileSync(file!))), {
      notes: createNoteRepository(db),
      media,
      withCollection: withNodeCollection,
    });
    const summary = await prepared.run({ keepProgress: true }, () => {});
    const rows = await db.all<{
      ord: number;
      fields: string;
      names: string;
      templates: string;
      css: string;
      cloze: number;
    }>(
      `SELECT c.ord, n.fields, t.fields AS names, t.templates, t.css, t.is_cloze AS cloze
     FROM cards c JOIN notes n ON n.id = c.note_id JOIN notetypes t ON t.id = n.notetype_id ORDER BY c.position`,
    );
    const files = new Set([...media.files.keys()].map((key) => key.slice(key.indexOf('/') + 1)));
    const problems = {
      emptyFront: 0,
      emptyBack: 0,
      leftoverTags: 0,
      scripts: 0,
      missingSounds: 0,
      missingImages: 0,
      noAnswer: 0,
      noSpeech: 0,
    };
    const sample: unknown[] = [];
    for (const row of rows) {
      const notetype = {
        isCloze: row.cloze === 1,
        fields: JSON.parse(row.names),
        templates: JSON.parse(row.templates),
      };
      const values = JSON.parse(row.fields) as string[];
      const { front, back } = renderCard(notetype, values, row.ord);
      if (!front.html.replace(/<[^>]*>/g, '').trim()) problems.emptyFront++;
      if (!back.html.replace(/<[^>]*>/g, '').trim()) problems.emptyBack++;
      if (/\{\{|\}\}/.test(front.html + back.html)) problems.leftoverTags++;
      if (/<script/i.test(front.html + back.html)) problems.scripts++;
      problems.missingSounds += [...front.sounds, ...back.sounds].filter((name) => !files.has(name)).length;
      for (const [, name] of back.html.matchAll(/<img[^>]*src="([^"]+)"/g))
        if (!files.has(decodeURIComponent(name))) problems.missingImages++;
      const accepted = acceptedAnswers(notetype, values, row.ord);
      if (accepted.length === 0) problems.noAnswer++;
      if (!spokenText(notetype, values)) problems.noSpeech++;
      if (sample.length < 2)
        sample.push({ names: notetype.fields, values, accepted, speech: spokenText(notetype, values), front, back });
    }
    const kinds: Record<string, number> = {};
    for (const name of files) {
      const kind = name.split('.').pop()!;
      kinds[kind] = (kinds[kind] ?? 0) + 1;
    }
    fs.writeFileSync(
      '.tools/real-deck.json',
      JSON.stringify(
        {
          ms: Date.now() - started,
          preview: prepared.preview,
          summary,
          problems,
          kinds,
          templates: rows[0].templates,
          css: rows[0].css,
          sample,
        },
        null,
        1,
      ),
    );
  },
  120_000,
);
