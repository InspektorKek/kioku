const SEPARATOR = '::';

/** With the parents: Anki's `JLPT::N5` lies in `JLPT`. */
const withParents = (tag: string) => tag.split(SEPARATOR).map((_, i, parts) => parts.slice(0, i + 1).join(SEPARATOR));

/**
 * The tags to choose from, in alphabetical order. A menu with thousands of rows helps nobody, so a deck with
 * more than `limit` offers only the top ones, and `isComplete` is false.
 */
export function tagChoices(tags: readonly string[], limit: number): { choices: string[]; isComplete: boolean } {
  const all = [...new Set(tags.flatMap(withParents))].filter((tag) => tag !== '');
  const isComplete = all.length <= limit;
  const shown = isComplete ? all : all.filter((tag) => !tag.includes(SEPARATOR));
  return { choices: shown.sort((a, b) => a.localeCompare(b, 'en', { numeric: true })).slice(0, limit), isComplete };
}
