import { useLayoutEffect, useRef, useState } from "react";
import { MIN_SIZE, names } from "./constants";
import { canPlace } from "./grid";
import { readLayout } from "./setDefaultLayouts";

function NumberField({ label, name, value, min = 0, max }) {
  return <label>{label}<input type="number" required name={name} defaultValue={value} min={min} max={max} /></label>;
}

function WidgetFields({ widget, grid, canPosition }) {
  const { settings, type, col, row, w, h } = widget;
  const min = MIN_SIZE[type];
  return <>
    {type !== "player" && <label>Title<input name="title" required defaultValue={settings.title ?? names[type]} /></label>}
    {type === "block" && <>
      <label>Text<textarea rows={4} name="text" defaultValue={settings.text} /></label>
      <label className="check"><input type="checkbox" name="list" defaultChecked={settings.list} />Number lines</label>
    </>}
    <div className="fields">
      <label>Background<input type="color" name="background" defaultValue={settings.background || "#0a0a0a"} /></label>
      {type !== "player" && <>
        <label>Title color<input type="color" name="color" defaultValue={settings.color || "#ffffff"} /></label>
        <label>Alignment<select name="align" defaultValue={settings.align}>
          <option value="left">Left</option><option value="center">Center</option><option value="right">Right</option>
        </select></label>
      </>}
    </div>
    {canPosition && <fieldset className="fields">
      <NumberField label="Column" name="col" value={col + 1} min={1} max={grid.columns} />
      <NumberField label="Row" name="row" value={row + 1} min={1} max={grid.rows} />
      <NumberField label="Width" name="w" value={w} min={min.w} max={grid.columns} />
      <NumberField label="Height" name="h" value={h} min={min.h} max={grid.rows} />
    </fieldset>}
  </>;
}

export default function SettingsDialog({ dialog, grid, defaults, commit, update, close }) {
  const { kind, widget, canPosition } = dialog;
  const ref = useRef(null);
  const [error, setError] = useState("");
  const output = kind === "Export grid" || kind === "Copy layout";
  useLayoutEffect(() => {
    const el = ref.current;
    el.showModal();
    if (output) el.querySelector("textarea").select();
    return () => el.close();
  }, [output]);

  function submit(e) {
    e.preventDefault();
    const data = Object.fromEntries(new FormData(e.currentTarget));
    if (widget) {
      const { title, text, color, background, align, list } = data;
      const rect = canPosition ? { col: data.col - 1, row: data.row - 1, w: +data.w, h: +data.h } : {};
      const next = { ...widget, ...rect, settings: { ...widget.settings, title, text, color, background, align, list: !!list } };
      if (!canPlace(next, grid)) return setError("This position overlaps a panel or falls outside the grid.");
      update(next);
    } else if (kind === "Grid settings") {
      const next = { ...grid, columns: +data.columns, rows: +data.rows, pattern: data.pattern, gap: +data.gap, radius: +data.radius };
      if (next.columns !== grid.columns) delete next.minColumns;
      if (!grid.widgets.every(w => canPlace(w, next))) return setError("Move or resize panels to fit the new grid first.");
      commit(next);
    } else if (kind === "Import layout") {
      try { commit(readLayout(data.layout, grid, defaults)); }
      catch { return setError("Use a layout for this page with all required panels and no overlaps."); }
    } else if (kind === "Reset layout") commit(defaults);
    close();
  }

  return <dialog ref={ref} onCancel={close} aria-labelledby="dialog-title">
    <form onSubmit={submit}>
      <div className="line"><h2 id="dialog-title">{kind}</h2>
        <button type="button" className="icon" aria-label="Close" onClick={close}>×</button>
      </div>
      {widget && <WidgetFields widget={widget} grid={grid} canPosition={canPosition} />}
      {kind === "Grid settings" && <>
        <p>With a mouse, hold Ctrl and drag a panel to move it, or drag an edge to resize. Drop over another panel to swap.</p>
        <div className="fields">
          <NumberField label="Columns" name="columns" value={grid.columns} min={6} max={64} />
          <NumberField label="Rows" name="rows" value={grid.rows} min={4} max={100} />
        </div>
        <div className="fields">
          <NumberField label="Gap (px)" name="gap" value={grid.gap} max={32} />
          <NumberField label="Radius (px)" name="radius" value={grid.radius} max={32} />
        </div>
        <label>Grid pattern<select name="pattern" defaultValue={grid.pattern}>
          <option value="dots">Dots</option><option value="lines">Lines</option><option value="none">None</option>
        </select></label>
      </>}
      {kind === "Reset layout" && <p>Restore the default panels and grid for this screen size? Your media is unaffected.</p>}
      {kind === "Import layout" && <label>Paste a layout snippet or grid JSON to replace this layout.
        <textarea name="layout" required rows={9} /></label>}
      {output && <label>Copy this layout to save or share it.
        <textarea readOnly rows={10} value={dialog.text ?? JSON.stringify(grid, null, 2)} onClick={e => e.target.select()} /></label>}
      {error && <p role="alert">{error}</p>}
      <div className="actions">
        {!output && <button type="button" onClick={close}>Cancel</button>}
        <button className="primary">{output ? "Done" : kind === "Reset layout" ? "Reset" : "Apply"}</button>
      </div>
    </form>
  </dialog>;
}
