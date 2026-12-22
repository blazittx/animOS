import { DESKTOP, MOBILE, GRID_STYLE, MIN_SIZE } from "./constants.js";
import { canPlace } from "./grid.js";

// Each panel has a phone and desktop rectangle: column, row, width, height.
const layouts = {
  home: {
    brand:        [[0, 0, 5, 2], [12, 0, 6, 2]],
    importLink:   [[5, 0, 3, 2], [18, 0, 4, 2]],
    player:       [[0, 2, 8, 11], [12, 2, 10, 12]],
    quick:        [[0, 13, 8, 3], [12, 14, 10, 3]],
    libraryLink:  [[0, 16, 4, 2], [12, 17, 5, 2]],
    settingsLink: [[4, 16, 4, 2], [17, 17, 5, 2]],
  },
  library: {
    backLink:   [[0, 0, 5, 2], [6, 0, 16, 2]],
    importLink: [[5, 0, 3, 2], [22, 0, 6, 2]],
    library:    [[0, 2, 8, 16], [6, 2, 22, 17]],
  },
  design: {
    backLink:  [[0, 0, 5, 2], [6, 0, 16, 2]],
    doneLink:  [[5, 0, 3, 2], [22, 0, 6, 2]],
    player:    [[0, 2, 8, 9], [6, 2, 11, 14]],
    animation: [[0, 11, 8, 7], [17, 2, 11, 10]],
  },
  settings: {
    backLink: [[0, 0, 8, 2], [6, 0, 22, 2]],
    player:   [[0, 2, 8, 10], [6, 2, 11, 14]],
    display:  [[0, 12, 8, 6], [17, 2, 11, 7]],
  },
};

export function defaultGrid(mobile, page = "home") {
  const widgets = Object.entries(layouts[page]).map(([type, bounds]) => {
    const [col, row, w, h] = bounds[mobile ? 0 : 1];
    const settings = type === "brand" || type.endsWith("Link") ? { align: "center" } : {};
    if (type === "importLink" || type === "doneLink") {
      settings.background = "#ffffff";
      settings.color = "#101010";
    }
    return { id: type, type, col, row, w, h, locked: false, pinned: type === "player", settings };
  });
  return { ...(mobile ? MOBILE : DESKTOP), ...GRID_STYLE, widgets };
}

export const formatLayoutSnippet = (layout, name) =>
  `export const ${name} = ${JSON.stringify(layout, null, 2)};`;

export function readSavedLayout(text, defaults) {
  const grid = JSON.parse(text);
  const controls = defaults.widgets.filter(w => w.row === 0);
  // Older boards reserved space for the header outside the grid.
  if (!grid.widgets.some(w => controls.some(c => c.type === w.type))) {
    grid.rows += 2;
    for (const widget of grid.widgets) widget.row += 2;
    if (grid.columns < defaults.columns) {
      const split = grid.columns - (controls.length === 2 ? 3 : 0);
      controls[0] = { ...controls[0], col: 0, w: split };
      if (controls[1]) controls[1] = { ...controls[1], col: split, w: 3 };
    }
    grid.widgets.unshift(...controls);
  }
  return validateLayout(grid, defaults, defaults);
}

export function readLayout(text, base, defaults = base) {
  const data = JSON.parse(text.trim().replace(/^export\s+const\s+\w+\s*=\s*/, "").replace(/;$/, ""));
  return validateLayout(data, base, defaults);
}

function validateLayout(data, base, defaults) {
  const { columns, rows, pattern, gap, radius, widgets } = Array.isArray(data)
    ? { ...base, widgets: data } : data;
  const grid = { columns, rows, pattern, gap, radius, widgets: [] };
  if (Number.isInteger(data.minColumns) && data.minColumns >= 6 && data.minColumns <= columns) {
    grid.minColumns = data.minColumns;
  }
  if (![columns, rows, gap, radius].every(Number.isInteger) ||
      columns < 6 || columns > 64 || rows < 4 || rows > 100 ||
      gap < 0 || gap > 32 || radius < 0 || radius > 32 ||
      !["dots", "lines", "none"].includes(pattern) || !Array.isArray(widgets)) {
    throw new Error("Invalid grid settings");
  }
  for (const item of widgets) {
    const { id, type, settings = {}, locked = false, pinned = false } = item;
    if (typeof type !== "string" || !Object.hasOwn(MIN_SIZE, type) ||
        typeof id !== "string" || !id || (Object.hasOwn(MIN_SIZE, id) && id !== type) ||
        grid.widgets.some(w => w.id === id || (type !== "block" && w.type === type)) ||
        typeof locked !== "boolean" || typeof pinned !== "boolean" || (locked && pinned) ||
        !settings || typeof settings !== "object" || Array.isArray(settings) ||
        ["title", "text", "background", "align", "color"].some(k => k in settings && typeof settings[k] !== "string") ||
        (settings.color && !/^#[\da-f]{6}$/i.test(settings.color)) ||
        !canPlace(item, grid)) throw new Error("Invalid or overlapping widgets");
    const { col, row, w, h } = item;
    grid.widgets.push({ id, type, col, row, w, h, locked, pinned, settings });
  }
  const allowed = defaults.widgets.map(w => w.type);
  if (grid.widgets.some(w => w.type !== "block" && !allowed.includes(w.type)) ||
      allowed.some(type => type !== "quick" && !grid.widgets.some(w => w.type === type))) {
    throw new Error("Layout belongs to another page or is missing a required panel");
  }
  return grid;
}
