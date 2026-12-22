import { GRID_SIZE, MIN_SIZE } from "./constants.js";
import { findSpace, isFree } from "./collision.js";

export const clamp = (n, min, max) => Math.max(min, Math.min(n, max));
export const rectOf = ({ col, row, w, h }) => ({ col, row, w, h });

export function fitMobileGrid(grid, width, height) {
  const cell = Math.min(GRID_SIZE, height / grid.rows);
  const minColumns = grid.minColumns ?? grid.columns;
  const columns = clamp(Math.ceil(width / cell), minColumns, 64);
  if (columns === grid.columns) return grid;

  // Round shared edges once so adjacent panels still meet on the same grid line.
  const edge = col => Math.round(col * columns / grid.columns);
  const widgets = grid.widgets.map(widget => {
    const col = edge(widget.col);
    return { ...widget, col, w: edge(widget.col + widget.w) - col };
  });
  if (widgets.some(w => w.w < MIN_SIZE[w.type].w)) return grid;
  return { ...grid, minColumns, columns, widgets };
}

export function gridMetrics(width, height, { columns, rows }, mobile) {
  const cell = Math.min(GRID_SIZE, width / columns, height / rows);
  const freeWidth = Math.max(0, width - columns * cell);
  const freeHeight = Math.max(0, height - rows * cell);
  if (mobile) return { cell, x: freeWidth / 2, y: freeHeight / 2 };

  // Preserve the Finance template's whole-cell alignment on desktop.
  const center = (space, phase) => {
    const origin = cell * phase;
    const snapped = origin + Math.round((space / 2 - origin) / cell) * cell;
    return snapped < 0 || snapped > space ? Math.max(0, space / 2) : snapped;
  };
  return { cell, x: center(freeWidth, 0.36), y: center(freeHeight, 0.32) };
}

export function gridPoint({ clientX, clientY }, board, columns) {
  const { left, top, width } = board.getBoundingClientRect();
  const cell = width / columns;
  return { col: (clientX - left) / cell, row: (clientY - top) / cell };
}

function fits(type, { w, h }) {
  return w >= MIN_SIZE[type].w && h >= MIN_SIZE[type].h;
}

export function canPlace(widget, { widgets, columns, rows }) {
  const { col, row, w, h } = widget;
  return [col, row, w, h].every(Number.isInteger) && fits(widget.type, widget)
    && col >= 0 && row >= 0 && col + w <= columns && row + h <= rows
    && isFree(widget, widgets);
}

export function addWidget(grid, type, preferred, source) {
  const { widgets } = grid;
  if (type !== "block" && widgets.some(w => w.type === type)) return null;
  let id = type;
  if (type === "block") {
    let n = 1;
    while (widgets.some(w => w.id === `block-${n}`)) n++;
    id = `block-${n}`;
  }
  const size = source ? rectOf(source) : MIN_SIZE[type];
  const widget = { id, type, ...size, locked: false, pinned: false, settings: source?.settings ?? {} };
  return findSpace(widget, widgets, grid, preferred);
}

export function sortWidgets(grid) {
  const fixed = w => w.locked || w.pinned;
  const placed = grid.widgets.filter(fixed);
  const movable = grid.widgets.filter(w => !fixed(w)).sort((a, b) => b.w * b.h - a.w * a.h);
  for (const widget of movable) {
    const next = findSpace(widget, placed, grid);
    if (!next) return null;
    placed.push(next);
  }
  return grid.widgets.map(w => placed.find(p => p.id === w.id));
}

export function moveWidget(widget, dx, dy, grid) {
  if (widget.locked) return widget;
  const col = clamp(widget.col + dx, 0, grid.columns - widget.w);
  const row = clamp(widget.row + dy, 0, grid.rows - widget.h);
  const moved = { ...widget, col, row };
  return isFree(moved, grid.widgets) ? moved : findSpace(widget, grid.widgets, grid, moved);
}

export function canSwap(a, b) {
  return a.id !== b.id && !a.locked && !b.locked && fits(a.type, b) && fits(b.type, a);
}

export function swapWidgets(widgets, a, b) {
  if (!canSwap(a, b)) return widgets;
  return widgets.map(widget => {
    if (widget.id === a.id) return { ...a, ...rectOf(b) };
    if (widget.id === b.id) return { ...b, ...rectOf(a) };
    return widget;
  });
}

// Keep the opposite edge stationary, including when a corner hits an obstacle.
export function resizeWidget(widget, handle, dx, dy, grid) {
  if (widget.locked) return widget;
  const { col, row, w, h, type } = widget;
  const west = handle.includes("w");
  const north = handle.includes("n");
  const width = clamp(w + (west ? -dx : handle.includes("e") ? dx : 0),
    MIN_SIZE[type].w, west ? col + w : grid.columns - col);
  const height = clamp(h + (north ? -dy : handle.includes("s") ? dy : 0),
    MIN_SIZE[type].h, north ? row + h : grid.rows - row);

  let best = widget;
  let distance = Infinity;
  for (let x = width; x >= Math.min(width, w); x--) {
    for (let y = height; y >= Math.min(height, h); y--) {
      const d = (width - x) ** 2 + (height - y) ** 2;
      if (d >= distance) break;
      const next = { ...widget, col: west ? col + w - x : col, row: north ? row + h - y : row, w: x, h: y };
      if (!isFree(next, grid.widgets)) continue;
      if (!d) return next;
      distance = d;
      best = next;
    }
  }
  return best;
}
