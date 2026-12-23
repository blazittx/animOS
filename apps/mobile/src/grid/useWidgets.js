import { useEffect, useMemo, useState } from "react";
import { defaultGrid, readSavedLayout } from "./setDefaultLayouts.js";
import { gridMetrics } from "./grid.js";
import { MOBILE_BREAKPOINT } from "./constants.js";

function load(mobile, page) {
  const name = `ANIMOS_${page.toUpperCase()}_LAYOUT${mobile ? "_MOBILE" : ""}`;
  const key = `animos:grid:${name}`;
  const defaults = defaultGrid(mobile, page);
  const initial = { key, name, defaults, grid: defaults, past: [], future: [] };
  try {
    const saved = localStorage.getItem(key);
    return saved ? { ...initial, grid: readSavedLayout(saved, defaults) } : initial;
  } catch {
    return { ...initial, warning: "Could not load the saved layout." };
  }
}

export function useWidgets(scroller, page, editing) {
  const [{ width, height }, setViewport] = useState({ width: innerWidth, height: innerHeight });
  const [layouts, setLayouts] = useState({});
  const mobile = width < MOBILE_BREAKPOINT;
  const mode = mobile ? "mobile" : "desktop";
  const initial = useMemo(() => load(mobile, page), [mobile, page]);
  const current = layouts[initial.key] ?? initial;
  const { grid, past, future } = current;

  useEffect(() => {
    const observer = new ResizeObserver(([entry]) => setViewport(entry.contentRect));
    observer.observe(scroller.current);
    return () => observer.disconnect();
  }, [scroller]);

  function save(next, history) {
    let warning;
    try {
      localStorage.setItem(current.key, JSON.stringify(next));
    } catch {
      warning = "Could not save the layout.";
    }
    setLayouts(prev => ({ ...prev, [current.key]: { ...current, ...history, grid: next, warning } }));
  }

  function commit(next) {
    if (JSON.stringify(grid) === JSON.stringify(next)) return;
    save(next, { past: [...past.slice(-49), grid], future: [] });
  }

  const bounds = editing ? { columns: grid.columns, rows: grid.rows + 2 } : grid;
  return {
    ...current, mode, commit, metrics: gridMetrics(width, height, bounds, mobile),
    undo: past.length ? () => save(past.at(-1), { past: past.slice(0, -1), future: [grid, ...future] }) : null,
    redo: future.length ? () => save(future[0], { past: [...past, grid], future: future.slice(1) }) : null,
  };
}
