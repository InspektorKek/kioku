export type CourseId = 'kana' | 'kanji' | 'wanikani';

export interface CourseInfo {
  id: CourseId;
  /** Also the name of the course's deck. */
  title: string;
  subtitle: string;
  symbol: 'character.ja' | 'character.book.closed.ja' | 'book.closed';
  /** A card counts as known when its interval reaches this many days. */
  knownDays: number;
}

export const COURSES: readonly CourseInfo[] = [
  { id: 'kana', title: 'Kana', subtitle: 'Hiragana and katakana', symbol: 'character.ja', knownDays: 1 },
  // The stage Guru: every card was remembered at least once after its lesson.
  { id: 'kanji', title: 'Kanji', subtitle: '247 kanji with stories', symbol: 'character.book.closed.ja', knownDays: 7 },
  { id: 'wanikani', title: 'WaniKani', subtitle: '60 levels of radicals, kanji and words', symbol: 'book.closed', knownDays: 7 },
];

/** The next level opens when this share of the current one is known. */
export const KNOWN_TO_UNLOCK = 0.9;
