import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { Lock, Pin } from "lucide-react";
import { useWidgets } from "./useWidgets";
import { useDragAndResize } from "./useDragAndResize";
import { addWidget, clamp, gridPoint, sortWidgets } from "./grid";
import { names } from "./constants";
import { formatLayoutSnippet } from "./setDefaultLayouts";
import SettingsDialog from "./SettingsDialog";
import "./grid.css";

const placement = ({ col, row, w, h }) => ({
  "--col": col, "--row": row, "--w": w, "--h": h,
});

function WidgetItem({ widget, preview, onStart, onEdit, panel, action }) {
  const { id, type, locked, pinned, settings } = widget;
  const link = type === "brand" || type.endsWith("Link");
  const active = preview?.widget.id === id;
  const target = preview?.target?.id === id;
  const dragging = active && !preview.handle;
  const rect = active && preview.handle ? preview.next : widget;
  const style = { ...placement(rect), backgroundColor: settings.background };
  if (dragging) {
    style["--col"] += preview.dx;
    style["--row"] += preview.dy;
  }
  return <>
    {!preview && type !== "player" && <div className="placement grid-mask" style={placement(widget)} />}
    {dragging && !preview.target && <div className="placement shadow" style={placement(preview.next)} />}
    <article className={`placement widget ${active ? "active" : ""} ${target ? "swap" : ""}`}
      style={style} data-widget-id={id} data-type={type} data-movable={!!onStart} data-pinned={pinned} tabIndex={0}
      onPointerDown={onStart} onDoubleClick={e => { if (!e.target.closest("button,input,select,textarea,a,label")) onEdit?.(); }}>
      {link ? <button className="destination widget-heading" {...action}
        style={{ color: settings.color, textAlign: settings.align }}>
        {action.disabled ? "Loading…" : <>{panel}{settings.title ?? names[type]}</>}
      </button> : <div className={`widget-body ${type}`}>
        {type !== "player" && <div className="line panel-head">
          <h2 className="widget-heading" style={{ color: settings.color, textAlign: settings.align }}>
            {settings.title ?? names[type]}
            {locked ? <Lock aria-label="Locked" /> : pinned && <Pin aria-label="Pinned" />}
          </h2>
          {action}
        </div>}
        {type === "block" ? <div className="widget-copy" style={{ textAlign: settings.align }}>
          {settings.list ? <ol>{settings.text?.split("\n").map((line, i) => <li key={i}>{line}</li>)}</ol>
            : <p>{settings.text ?? "Tap or double-click to edit your notes."}</p>}
        </div> : panel}
      </div>}
      {onStart && ["n", "s", "e", "w", "nw", "ne", "sw", "se"].map(dir =>
        <div key={dir} data-handle={dir} className={`handle ${dir}`} />)}
      {target && <span className="swap-label">SWAP</span>}
      {active && preview.handle && <span className="size-label">{rect.w} × {rect.h}</span>}
    </article>
  </>;
}

function ContextMenu({ menu, close, children }) {
  const ref = useRef(null);
  useLayoutEffect(() => {
    const el = ref.current;
    el.style.left = `${clamp(menu.x, 8, innerWidth - el.offsetWidth - 8)}px`;
    el.style.top = `${clamp(menu.y, 8, innerHeight - el.offsetHeight - 8)}px`;
    el.querySelector("button")?.focus({ preventScroll: true });
    const outside = e => { if (!el.contains(e.target)) close(); };
    const escape = e => { if (e.key === "Escape") close(); };
    document.addEventListener("pointerdown", outside);
    document.addEventListener("focusin", outside);
    document.addEventListener("scroll", outside, true);
    window.addEventListener("keydown", escape);
    window.addEventListener("resize", close);
    return () => {
      document.removeEventListener("pointerdown", outside);
      document.removeEventListener("focusin", outside);
      document.removeEventListener("scroll", outside, true);
      window.removeEventListener("keydown", escape);
      window.removeEventListener("resize", close);
    };
  }, [menu, close]);
  return <div ref={ref} className="context-menu" onContextMenu={e => e.preventDefault()}
    onClick={e => { if (e.target.closest("button")) close(); }}>{children}</div>;
}

export default function PageTemplate({ page, panels, actions, notify, output }) {
  const main = useRef(null);
  const board = useRef(null);
  const { grid, name, mode, metrics, warning, undo, redo, commit, defaults } = useWidgets(main, page);
  const { widgets, columns, rows, pattern, gap, radius } = grid;
  const { cell, x, y } = metrics;
  const [menu, setMenu] = useState(null);
  const [dialog, setDialog] = useState(null);
  const [outline, setOutline] = useState(false);
  const [ctrl, setCtrl] = useState(false);
  const { preview, start, events, cancel } = useDragAndResize(board, grid, commit);
  const desktop = mode === "desktop" && !output;
  const widget = menu?.widget;
  const available = ["block"];
  if (page === "home" && !widgets.some(w => w.type === "quick")) available.unshift("quick");

  useEffect(() => { if (warning) notify(warning); }, [warning, notify]);
  useLayoutEffect(() => {
    setDialog(null);
    setMenu(null);
    cancel();
    main.current.scrollTop = 0;
  }, [page, mode, output]);
  useEffect(() => {
    const mouse = matchMedia("(pointer: fine)");
    function keydown(e) {
      if (output || dialog || preview || e.target.closest?.("input,textarea,select,[contenteditable],dialog")) return;
      if (e.key === "Control" && mouse.matches) setCtrl(true);
      if (e.key === "F2") {
        e.preventDefault();
        setOutline(value => !value);
      }
      if (!e.ctrlKey && !e.metaKey) return;
      const key = e.key.toLowerCase();
      if (key !== "z" && key !== "y") return;
      e.preventDefault();
      setMenu(null);
      (key === "y" || e.shiftKey ? redo : undo)?.();
    }
    const reset = () => {
      setCtrl(false);
      cancel();
    };
    const keyup = e => { if (e.key === "Control") reset(); };
    window.addEventListener("keydown", keydown);
    window.addEventListener("keyup", keyup);
    window.addEventListener("blur", reset);
    window.addEventListener("resize", reset);
    mouse.addEventListener("change", reset);
    return () => {
      window.removeEventListener("keydown", keydown);
      window.removeEventListener("keyup", keyup);
      window.removeEventListener("blur", reset);
      window.removeEventListener("resize", reset);
      mouse.removeEventListener("change", reset);
    };
  }, [dialog, preview, undo, redo, output]);

  function open(e) {
    if (output || e.target.closest("input,textarea,select")) return;
    e.preventDefault();
    cancel();
    const trigger = e.target.closest("[data-widget-id]");
    setMenu({ x: e.clientX, y: e.clientY, widget: widgets.find(w => w.id === trigger?.dataset.widgetId),
      point: gridPoint(e, board.current, columns) });
  }

  function add(type, source) {
    const next = addWidget(grid, type, menu.point, source);
    if (!next) return notify("Not enough room. Resize a panel or increase the grid size.");
    commit({ ...grid, widgets: [...widgets, next] });
    requestAnimationFrame(() => board.current?.querySelector(".widget:last-of-type")?.scrollIntoView({ block: "nearest" }));
  }

  function sort() {
    const sorted = sortWidgets(grid);
    if (!sorted) return notify("The panels don’t fit. Layout unchanged.");
    commit({ ...grid, widgets: sorted });
  }

  async function copy() {
    const text = formatLayoutSnippet(widgets, name);
    try { await navigator.clipboard.writeText(text); }
    catch { setDialog({ kind: "Copy layout", text }); }
  }

  const edit = widget => setDialog({ kind: "Edit panel", widget, canPosition: ctrl && !widget.locked });
  const update = widget => commit({ ...grid, widgets: widgets.map(w => w.id === widget.id ? widget : w) });
  const remove = () => commit({ ...grid, widgets: widgets.filter(w => w !== widget) });

  return <>
    <main ref={main}>
      <div className={`surface ${pattern}`} onContextMenu={open} onClick={e => {
        if (e.nativeEvent.pointerType !== "touch" || e.target.closest("a,button,label,input,textarea,select")) return;
        if (desktop || e.target.closest(".block")) open(e);
      }} style={{
        "--cell": `${cell}px`, "--x": `${x}px`, "--y": `${y}px`,
        "--gap": `${mode === "mobile" ? clamp(2 * cell - 44, 0, gap) : gap}px`, "--radius": `${radius}px`,
      }}>
        <div ref={board} className={`board ${outline ? "outlined" : ""} ${preview ? "moving" : ""}`}
          style={{ width: columns * cell, height: rows * cell }}
          aria-label={`${mode} grid, ${columns} columns, ${rows} rows`} tabIndex={0}
          onDragStart={e => e.preventDefault()} {...(ctrl && !output && events)}>
          {outline && <small className="bounds">{columns} × {rows}</small>}
          {widgets.map(w => <WidgetItem key={w.id} widget={w} preview={preview} panel={panels[w.type]}
            action={w.type === "brand" ? { onClick: open, title: "Layout options" } : actions[w.type]}
            onStart={ctrl && !output && !w.locked ? e => start(e, w) : undefined}
            onEdit={desktop || w.type === "block" ? () => edit(w) : undefined} />)}
        </div>
      </div>
    </main>
    {menu && <ContextMenu menu={menu} close={() => setMenu(null)}>
      {widget && <>
        <button onClick={() => edit(widget)}>Edit panel</button>
        <button onClick={() => update({ ...widget, locked: false, pinned: !widget.pinned })}>{widget.pinned ? "Unpin" : "Pin"}</button>
        <button onClick={() => update({ ...widget, pinned: false, locked: !widget.locked })}>{widget.locked ? "Unlock" : "Lock"}</button>
        {widget.type === "block" && <button onClick={() => add("block", widget)}>Duplicate</button>}
        {["block", "quick"].includes(widget.type) && <button className="danger" onClick={remove}>Remove panel</button>}
        <hr />
      </>}
      {available.map(type => <button key={type} onClick={() => add(type)}>+ {names[type]}</button>)}
      <hr />
      {undo && <button onClick={undo}>Undo</button>}
      {redo && <button onClick={redo}>Redo</button>}
      <button onClick={sort}>Auto-sort</button>
      <button onClick={copy}>Copy layout</button>
      {["Grid settings", "Export grid", "Import layout", "Reset layout"].map(kind =>
        <button key={kind} onClick={() => setDialog({ kind })}>{kind}</button>)}
    </ContextMenu>}
    {dialog && <SettingsDialog {...{ dialog, grid, defaults, commit, update }} close={() => setDialog(null)} />}
  </>;
}
