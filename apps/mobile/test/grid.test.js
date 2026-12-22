import assert from "node:assert/strict";
import test from "node:test";
import { addWidget, canPlace, fitMobileGrid, gridMetrics, gridPoint, moveWidget, rectOf, resizeWidget, sortWidgets, swapWidgets } from "../src/grid/grid.js";
import { defaultGrid, formatLayoutSnippet, readLayout, readSavedLayout } from "../src/grid/setDefaultLayouts.js";

const block = (id, col, row, w = 4, h = 4) => ({ id, type: "block", col, row, w, h });
const desktop = defaultGrid(false);
const mobile = defaultGrid(true);

test("grid preserves Finance desktop alignment and centers the mobile board", () => {
  assert.deepEqual(gridMetrics(1920, 1080, desktop, false), { cell: 45, x: 196.2, y: 104.4 });
  assert.deepEqual(gridMetrics(360, 844, mobile, true), { cell: 45, x: 0, y: 17 });
  for (const [width, grid] of [[320, mobile], [768, desktop], [1260, desktop]]) {
    const { cell, x, y } = gridMetrics(width, 620, grid, grid === mobile);
    assert.ok(x >= 0 && y >= 0 && x + cell * grid.columns <= width);
  }
});

test("all mobile pages fill the width without scrolling or overlapping", () => {
  for (const [width, height, top, bottom] of [
    [320, 568, 20, 0], [375, 667, 20, 0], [390, 844, 47, 34],
    [393, 852, 59, 34], [430, 932, 59, 34], [600, 900, 0, 0], [844, 390, 0, 21],
  ]) {
    const available = height - top - bottom;
    for (const page of ["home", "library", "settings", "design"]) {
      const grid = fitMobileGrid(defaultGrid(true, page), width, available);
      const { cell, y } = gridMetrics(width, available, grid, true);
      assert.ok(Math.abs(cell * grid.columns - width) < 0.001);
      assert.ok(y >= 0 && y + cell * grid.rows <= available + 0.001);
      assert.ok(grid.widgets.every(w => canPlace(w, grid)));
      assert.equal(grid.widgets.reduce((area, w) => area + w.w * w.h, 0), grid.columns * grid.rows);
    }
  }
});

test("mobile panels share rounded boundaries without changing the saved grid", () => {
  const wide = fitMobileGrid(mobile, 430, 839);
  assert.equal(wide.columns, 10);
  assert.deepEqual(wide.widgets.map(w => [w.col, w.w]), [[0, 6], [6, 4], [0, 10], [0, 10], [0, 5], [5, 5]]);
  assert.equal(mobile.columns, 8);
  assert.equal(fitMobileGrid(mobile, 360, 810), mobile);
  assert.deepEqual(readSavedLayout(JSON.stringify(wide), mobile), wide);
});

test("saving a panel edit in landscape does not lock the phone to landscape columns", () => {
  const landscape = fitMobileGrid(mobile, 838, 409);
  landscape.widgets[0].locked = true;
  const saved = readSavedLayout(JSON.stringify(landscape), mobile);
  const portrait = fitMobileGrid(saved, 393, 759);
  assert.equal(portrait.columns, 10);
  assert.ok(portrait.widgets[0].locked);
  assert.ok(portrait.widgets.every(w => canPlace(w, portrait)));
});

test("short viewports fit the full grid without page scrolling", () => {
  for (const [width, height, grid] of [[667, 320, mobile], [844, 390, desktop], [1440, 720, desktop]]) {
    const { cell, y } = gridMetrics(width, height, grid, grid === mobile);
    assert.ok(Math.abs(y + grid.rows * cell - height) < 0.001);
  }
});

test("every page fits and round-trips independently on phone and desktop", () => {
  for (const page of ["home", "library", "settings", "design"]) {
    for (const small of [true, false]) {
      const grid = defaultGrid(small, page);
      assert.ok(grid.widgets.every(w => canPlace(w, grid)));
      assert.deepEqual(readLayout(JSON.stringify(grid), defaultGrid(!small, page)), grid);
      assert.deepEqual(readLayout(formatLayoutSnippet(grid.widgets, "LAYOUT"), grid), grid);
    }
  }
});

test("page controls are required grid widgets and layouts cannot replace another page", () => {
  assert.deepEqual(mobile.widgets.map(w => w.type), ["brand", "importLink", "player", "quick", "libraryLink", "settingsLink"]);
  for (const page of ["home", "library", "settings", "design"]) {
    const grid = defaultGrid(true, page);
    const top = grid.widgets.filter(w => w.row === 0);
    assert.equal(top.reduce((sum, w) => sum + w.w, 0), grid.columns);
    for (const control of top) {
      assert.throws(() => readLayout(JSON.stringify(grid.widgets.filter(w => w !== control)), grid));
    }
  }
  const library = defaultGrid(true, "library");
  assert.throws(() => readLayout(JSON.stringify(library), mobile));
  assert.throws(() => readLayout(JSON.stringify(mobile), library));
  assert.throws(() => readLayout(JSON.stringify(mobile.widgets.slice(0, 3)), mobile));
});

test("saved boards gain the controls once and keep their customized panels", () => {
  const library = defaultGrid(true, "library");
  const gallery = { ...library.widgets.find(w => w.type === "library"), row: 0, w: 6, locked: true };
  const old = { ...library, columns: 6, rows: 16, widgets: [gallery] };
  const grid = readSavedLayout(JSON.stringify(old), library);
  assert.deepEqual(grid.widgets.map(w => w.type), ["backLink", "importLink", "library"]);
  assert.deepEqual(grid.widgets[2], { ...gallery, row: 2 });
  assert.equal(grid.rows, 18);
  assert.deepEqual(readSavedLayout(JSON.stringify(grid), library), grid);
});

test("pointer positions include scroll offset and fractional cells", () => {
  const board = { getBoundingClientRect: () => ({ left: 30, top: -250, width: 356 }) };
  assert.deepEqual(gridPoint({ clientX: 119, clientY: 729 }, board, 8), { col: 2, row: 22 });
});

test("new panels fill vacancies without duplicating controls", () => {
  const grid = { ...defaultGrid(true), rows: mobile.rows + 4 };
  assert.equal(addWidget(grid, "player"), null);
  const next = addWidget(grid, "block", { col: 7, row: 0 });
  assert.deepEqual(rectOf(next), { col: 4, row: mobile.rows, w: 4, h: 4 });
  grid.widgets.push(next);
  grid.widgets.push(addWidget(grid, "block"));
  assert.equal(addWidget(grid, "block"), null);
});

test("drag clamps to edges, avoids occupied cells and respects locks", () => {
  const a = block("a", 0, 0);
  const b = { ...block("b", 4, 0), locked: true };
  const grid = { ...desktop, widgets: [a, b] };
  assert.equal(moveWidget(b, 6, 4, grid), b);
  assert.equal(moveWidget(a, 3, 0, grid).col, 0);
  assert.deepEqual(rectOf(moveWidget(a, 80, 80, grid)), { col: 30, row: 15, w: 4, h: 4 });
});

test("swaps preserve widget identity, locks and minimum sizes", () => {
  const { brand: a, importLink: b, player } = Object.fromEntries(mobile.widgets.map(w => [w.type, w]));
  const swapped = swapWidgets([a, b], a, b);
  assert.deepEqual(swapped, [{ ...a, ...rectOf(b) }, { ...b, ...rectOf(a) }]);
  for (const other of [{ ...b, locked: true }, player]) {
    const list = [a, other];
    assert.equal(swapWidgets(list, a, other), list);
  }
});

test("all eight handles preserve opposite anchors and respect neighbours and bounds", () => {
  const a = block("a", 7, 6, 8, 6);
  const grid = { ...desktop, widgets: [a, block("b", 1, 1), block("c", 16, 10)] };
  for (const handle of ["n", "s", "e", "w", "ne", "nw", "se", "sw"]) {
    for (const dx of [-50, -2, 0, 4, 50]) {
      for (const dy of [-50, -4, 0, 2, 50]) {
        const next = resizeWidget(a, handle, dx, dy, grid);
        assert.ok(canPlace(next, grid));
        if (!handle.includes("w")) assert.equal(next.col, a.col);
        if (!handle.includes("n")) assert.equal(next.row, a.row);
        if (!handle.includes("e")) assert.equal(next.col + next.w, a.col + a.w);
        if (!handle.includes("s")) assert.equal(next.row + next.h, a.row + a.h);
      }
    }
  }
  assert.deepEqual(rectOf(resizeWidget(a, "se", 20, 20, grid)), { col: 7, row: 6, w: 9, h: 13 });
});

test("auto-sort leaves pinned and locked panels in place and fails atomically", () => {
  const fixed = { ...block("a", 0, 0), pinned: true };
  const locked = { ...block("b", 4, 0), locked: true };
  const sorted = sortWidgets({ ...mobile, widgets: [fixed, locked, block("c", 3, 20)] });
  assert.deepEqual(sorted, [fixed, locked, block("c", 0, 4)]);
  const grid = { columns: 10, rows: 10, widgets: [
    block("top", 0, 0, 6, 4), block("right", 6, 0, 4, 6),
    block("bottom", 4, 6, 6, 4), block("left", 0, 4, 4, 6),
  ] };
  assert.ok(grid.widgets.every(w => canPlace(w, grid)));
  assert.equal(sortWidgets(grid), null);
});

test("reject malformed, overlapping and incomplete layouts", () => {
  const a = block("a", 0, 0);
  for (const extra of [[a, a], [a, block("b", 3, 0)], [{ ...a, col: -1 }],
    [{ ...a, w: 1 }], [{ ...a, type: "unknown" }], [{ ...a, settings: { text: {} } }]]) {
    assert.throws(() => readLayout(JSON.stringify([...desktop.widgets, ...extra]), desktop));
  }
  assert.throws(() => readLayout("export const A = window.doSomething();", desktop));
  assert.throws(() => readLayout("[]", desktop));
});
