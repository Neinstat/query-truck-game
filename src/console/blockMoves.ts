/**
 * Drag-and-drop SQL cards (9.5): the list of placed blocks is a list of tray indexes; these pure
 * helpers put a block at a gap, so a forgotten word can be inserted without starting over.
 */

/** Put tray block `block` into the answer at gap `gap` (0 = before the first). A block already placed moves instead of doubling. */
export function dropBlock(placed: readonly number[], block: number, gap: number): number[] {
  const from = placed.indexOf(block);
  const rest = placed.filter((b) => b !== block);
  // Removing a block before the gap shifts the gap one to the left.
  const at = Math.max(0, Math.min(rest.length, from !== -1 && from < gap ? gap - 1 : gap));
  return [...rest.slice(0, at), block, ...rest.slice(at)];
}

/** Put `block` at gap `gap` of `rest` (the cards that stay: 0 = before the first), without changing `rest`. */
export function insertAt(rest: readonly number[], block: number, gap: number): number[] {
  const at = Math.max(0, Math.min(rest.length, gap));
  return [...rest.slice(0, at), block, ...rest.slice(at)];
}

export type Box = { left: number; right: number; top: number; bottom: number };

/**
 * The gap nearest to the pointer, so a card can be dropped anywhere in the answer box, on a card or between
 * rows, not only on a thin gap. `boxes` are the placed cards in order; the result is a gap index (0 = before the first).
 */
export function nearestGap(boxes: readonly Box[], x: number, y: number): number {
  if (boxes.length === 0) return 0;
  let best = 0;
  let bestDist = Infinity;
  boxes.forEach((b, i) => {
    const dx = x < b.left ? b.left - x : x > b.right ? x - b.right : 0;
    const dy = y < b.top ? b.top - y : y > b.bottom ? y - b.bottom : 0;
    // Pick the row first (vertical distance), then the nearest card inside that row.
    const d = dy * 1e6 + dx;
    if (d < bestDist) {
      bestDist = d;
      best = i;
    }
  });
  const b = boxes[best];
  return x < (b.left + b.right) / 2 ? best : best + 1;
}
