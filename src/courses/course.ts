import type { AnkiCollection, AnkiNotetype } from '@/anki/collection';
import { COURSES, type CourseId } from '@/domain/courses';
import { DECK_SEPARATOR } from '@/domain/deckTree';

export interface CourseContent {
  id: CourseId;
  collection: AnkiCollection;
}

export interface Level {
  name: string;
  notes: { key: string; notetype: AnkiNotetype; fields: string[] }[];
}

/** A course is a deck like any other, with one subdeck per level in the order they open. */
export function buildCourse(id: CourseId, levels: readonly Level[]): CourseContent {
  const root = COURSES.find((course) => course.id === id)!.title;
  const notes = levels.flatMap((level, i) => level.notes.map((note) => ({ ...note, deckId: i + 1 })));
  return {
    id,
    collection: {
      notetypes: [...new Set(notes.map(({ notetype }) => notetype))],
      decks: levels.map((level, i) => ({ id: i + 1, name: [root, level.name].join(DECK_SEPARATOR) })),
      notes: notes.map(({ key, notetype, fields }, i) => ({ id: i + 1, guid: `kioku-${id}-${key}`, notetypeId: notetype.id, fields })),
      cards: notes.flatMap(({ deckId, notetype }, i) =>
        notetype.templates.map(({ ord }) => ({
          noteId: i + 1,
          deckId,
          ord,
          position: i,
          suspended: false,
          schedule: null,
        })),
      ),
      reviews: [],
    },
  };
}
