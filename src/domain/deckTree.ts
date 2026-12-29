import type { CourseId } from './courses';
import type { CardCounts } from './types';

export const DECK_SEPARATOR = '::';

export interface DeckRow extends CardCounts {
  id: number;
  /** Full Anki-style path, for example `Japanese::Core::Verbs`. */
  name: string;
  /** Meaningful on top-level decks only; subdecks share the limit of their root. */
  newPerDay: number;
  /** Set on the deck of a course and on each of its levels. */
  course: CourseId | null;
  /** 1 while a level of a course is not open yet. */
  locked: number;
  /** Where the deck was downloaded from, and which version. */
  source: string | null;
  sourceVersion: string | null;
}

export interface DeckNode extends CardCounts {
  id: number;
  name: string;
  /** Last path component. */
  title: string;
  newPerDay: number;
  /** New cards of open decks, also those beyond the daily limit that `new` keeps to. */
  unseen: number;
  course: CourseId | null;
  locked: number;
  source: string | null;
  sourceVersion: string | null;
  /** This deck plus all of its descendants. */
  scopeIds: number[];
  children: DeckNode[];
}

export function rootNameOf(name: string): string {
  return name.split(DECK_SEPARATOR, 1)[0];
}

/**
 * Builds the deck hierarchy with counts for today: children are summed into parents and `new` is
 * capped by what is left of the root's daily limit.
 */
export function buildDeckTree(
  rows: readonly DeckRow[],
  introducedToday: ReadonlyMap<string, number>,
): DeckNode[] {
  const nodes = new Map<string, DeckNode>();
  const roots: DeckNode[] = [];
  const sorted = [...rows].sort((a, b) => a.name.localeCompare(b.name, 'en', { numeric: true }));
  // Parents first, whatever the collation does with the separator.
  sorted.sort((a, b) => depth(a.name) - depth(b.name));

  for (const row of sorted) {
    const node: DeckNode = { ...row, title: titleOf(row.name), unseen: 0, scopeIds: [row.id], children: [] };
    nodes.set(row.name, node);
    const parent = nodes.get(parentNameOf(row.name));
    if (parent) parent.children.push(node);
    else roots.push(node);
  }
  for (const root of roots) {
    sumChildren(root);
    const left = Math.max(0, root.newPerDay - (introducedToday.get(root.name) ?? 0));
    capNew(root, left, root.newPerDay);
  }
  return roots;
}

export function findDeck(nodes: readonly DeckNode[], id: number): DeckNode | undefined {
  for (const node of nodes) {
    if (node.id === id) return node;
    const found = findDeck(node.children, id);
    if (found) return found;
  }
  return undefined;
}

/** The top-level deck to go on with: the one studied last, or else the one with the most cards for today. */
export function deckToContinue(tree: readonly DeckNode[], lastStudied: number | null): DeckNode | undefined {
  const waiting = tree.filter((deck) => dueToday(deck) > 0).sort((a, b) => dueToday(b) - dueToday(a));
  return waiting.find((deck) => lastStudied !== null && deck.scopeIds.includes(lastStudied)) ?? waiting[0];
}

export function sumCounts(items: readonly CardCounts[]): CardCounts {
  return items.reduce<CardCounts>(
    (sum, item) => ({
      total: sum.total + item.total,
      known: sum.known + item.known,
      new: sum.new + item.new,
      learning: sum.learning + item.learning,
      review: sum.review + item.review,
    }),
    { total: 0, known: 0, new: 0, learning: 0, review: 0 },
  );
}

export function dueToday(counts: CardCounts): number {
  return counts.new + counts.learning + counts.review;
}

function sumChildren(node: DeckNode): void {
  node.children.forEach(sumChildren);
  Object.assign(node, sumCounts([node, ...node.children]));
  node.scopeIds = [node.id, ...node.children.flatMap((child) => child.scopeIds)];
}

function capNew(node: DeckNode, left: number, newPerDay: number): void {
  node.unseen = node.new;
  node.new = Math.min(node.new, left);
  node.newPerDay = newPerDay;
  node.children.forEach((child) => capNew(child, left, newPerDay));
}

const depth = (name: string) => name.split(DECK_SEPARATOR).length;
const titleOf = (name: string) => name.split(DECK_SEPARATOR).at(-1) ?? name;
const parentNameOf = (name: string) => name.split(DECK_SEPARATOR).slice(0, -1).join(DECK_SEPARATOR);
