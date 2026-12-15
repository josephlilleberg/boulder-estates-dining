// Dragging a list into order. A list is groups of ids: a family is one group, anything else is its own.

/**
 * Where a dragged row really lands when let go above `before` (null: the end). Within its own family
 * it goes exactly there; otherwise its whole family moves, and never into the middle of another one.
 */
export function dropPoint(groups: string[][], id: string, before: string | null): string | null {
  const own = groups.find((g) => g.includes(id));
  const at = groups.findIndex((g) => before !== null && g.includes(before));
  if (at < 0) return null;
  const g = groups[at]!;
  return g === own || g[0] === before ? before : (groups[at + 1]?.[0] ?? null);
}

/** The list's new order after dragging `id` above `before` (null: the end). */
export function moveInGroups(groups: string[][], id: string, before: string | null): string[] {
  const to = dropPoint(groups, id, before);
  const own = groups.find((g) => g.includes(id));
  if (!own || to === id) return groups.flat();
  const i = groups.indexOf(own);
  // Let go inside its family, or just under it: only its place in the family changes.
  const within = own.length > 1 && ((to !== null && own.includes(to)) || to === (groups[i + 1]?.[0] ?? null));
  const moving = within ? [id] : own;
  const rest = groups.flat().filter((x) => !moving.includes(x));
  const at = to === null ? rest.length : own.includes(to) && !within ? -1 : rest.indexOf(to);
  return at < 0 ? groups.flat() : [...rest.slice(0, at), ...moving, ...rest.slice(at)];
}
