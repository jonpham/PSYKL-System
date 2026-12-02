import { generateKeyBetween } from 'fractional-indexing';

import type { List } from '../../api/client';

function openLists(lists: readonly List[]): List[] {
  return lists.filter((list) => list.deleted_at === null).sort((a, b) => (a.position < b.position ? -1 : 1));
}

function respace(lists: List[]): List[] {
  let previous: string | null = null;
  return lists.map((list) => {
    previous = generateKeyBetween(previous, null);
    return { ...list, position: previous };
  });
}

/** A position after the last open list (Decision 7). */
function nextPosition(lists: readonly List[]): string {
  return generateKeyBetween(openLists(lists).at(-1)?.position ?? null, null);
}

/** A position between two lists, respacing every open list when they collide. */
function positionBetween(
  lists: readonly List[],
  before: List | null,
  after: List | null,
): { position: string; respaced: List[] } {
  try {
    return { position: generateKeyBetween(before?.position ?? null, after?.position ?? null), respaced: [] };
  } catch {
    const respaced = respace(openLists(lists));
    const positionOf = (list: List | null) =>
      list === null ? null : (respaced.find((each) => each.id === list.id)?.position ?? list.position);
    return { position: generateKeyBetween(positionOf(before), positionOf(after)), respaced };
  }
}

export { nextPosition, positionBetween };
