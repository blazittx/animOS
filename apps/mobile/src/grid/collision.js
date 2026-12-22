export const overlaps = (a, b) =>
  a.col < b.col + b.w && a.col + a.w > b.col &&
  a.row < b.row + b.h && a.row + a.h > b.row;

export const isFree = (rect, widgets) =>
  !widgets.some(other => other.id !== rect.id && overlaps(rect, other));

// Without a preferred position use row-major first fit (add / auto-sort).
export function findSpace(widget, occupied, grid, preferred) {
  let best = null;
  let distance = Infinity;
  for (let row = 0; row <= grid.rows - widget.h; row++) {
    for (let col = 0; col <= grid.columns - widget.w; col++) {
      const d = preferred ? (col - preferred.col) ** 2 + (row - preferred.row) ** 2 : 0;
      if (d >= distance) continue;
      const candidate = { ...widget, col, row };
      if (!isFree(candidate, occupied)) continue;
      if (!d) return candidate;
      best = candidate;
      distance = d;
    }
  }
  return best;
}
