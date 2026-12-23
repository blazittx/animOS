import { useEffect, useRef, useState } from "react";
import { canSwap, clamp, gridPoint, moveWidget, resizeWidget, swapWidgets } from "./grid.js";

export function useDragAndResize(board, grid, commit, { cell, editing, enterEdit }) {
  const gesture = useRef(null);
  const moved = useRef(false);
  const [preview, setPreview] = useState(null);

  function cancel() {
    clearTimeout(gesture.current?.timer);
    gesture.current = null;
    setPreview(null);
  }

  useEffect(() => {
    const escape = e => { if (e.key === "Escape") cancel(); };
    window.addEventListener("keydown", escape);
    return () => {
      window.removeEventListener("keydown", escape);
      clearTimeout(gesture.current?.timer);
    };
  }, [grid]);

  function start(e) {
    if (!e.isPrimary) return cancel();
    moved.current = false;
    const touch = e.pointerType === "touch";
    if (e.button !== 0 || (!touch && (e.pointerType !== "mouse" || !e.ctrlKey))) return;
    if (e.target.closest("input, a, textarea, select, label, [contenteditable], .edit-tools")) return;
    if (!touch && e.target.closest("button:not(.destination)")) return;

    const panel = e.target.closest("[data-widget-id]");
    if (!touch && panel?.dataset.movable !== "true") return;
    const widget = grid.widgets.find(w => w.id === panel?.dataset.widgetId);
    const drag = {
      widget, grid, panel, touch, pointerId: e.pointerId, x: e.clientX, y: e.clientY,
      handle: e.target.closest("[data-handle]")?.dataset.handle,
    };
    const capture = () => {
      if (!widget || widget.locked) return cancel();
      panel.setPointerCapture(drag.pointerId);
    };
    gesture.current = drag;
    if (!touch || editing) return capture();

    // Leave the original touch alone until the hold wins over a tap or swipe.
    drag.holding = true;
    drag.timer = setTimeout(() => {
      drag.holding = false;
      moved.current = true;
      enterEdit();
      capture();
    }, 550);
  }

  function finish() {
    const drag = gesture.current;
    cancel();
    if (!drag?.next || drag.grid !== grid) return;
    const { target, widget, next } = drag;
    const widgets = target ? swapWidgets(grid.widgets, widget, target)
      : grid.widgets.map(w => w.id === widget.id ? next : w);
    commit({ ...grid, widgets });
  }

  function move(e) {
    const drag = gesture.current;
    if (!drag || drag.pointerId !== e.pointerId) return;
    if ((!drag.touch && !e.ctrlKey) || drag.grid !== grid) return cancel();
    const distance = Math.hypot(e.clientX - drag.x, e.clientY - drag.y);
    if (drag.holding) {
      if (distance > 10) cancel();
      return;
    }
    if (!drag.next && distance < (drag.touch ? 10 : 5)) return;
    moved.current = true;
    const { widget, handle } = drag;
    const { col, row } = gridPoint(e, board.current, grid.columns);
    const dx = (e.clientX - drag.x) / cell;
    const dy = (e.clientY - drag.y) / cell;
    const target = !handle && grid.widgets.find(w => canSwap(widget, w) &&
      col >= w.col && col < w.col + w.w && row >= w.row && row < w.row + w.h);
    if (drag.target !== target) {
      clearTimeout(drag.timer);
      drag.target = target;
      if (target) drag.timer = setTimeout(finish, 1000);
    }
    drag.next = handle ? resizeWidget(widget, handle, Math.round(dx), Math.round(dy), grid)
      : moveWidget(widget, Math.round(dx), Math.round(dy), grid);
    setPreview({
      widget, handle, target, next: drag.next,
      dx: clamp(dx, -widget.col, grid.columns - widget.w - widget.col),
      dy: clamp(dy, -widget.row, grid.rows - widget.h - widget.row),
    });
  }

  function end(e) {
    const drag = gesture.current;
    if (drag?.pointerId !== e.pointerId) return;
    // Taking capture from a nested button also fires a loss event on that button.
    if (e.type === "lostpointercapture" && e.target !== drag.panel) return;
    if (e.type === "pointerup") {
      move(e);
      finish();
    } else cancel();
  }

  return { preview, cancel, events: {
    onPointerDown: start, onPointerMove: move, onPointerUp: end, onPointerCancel: end, onLostPointerCapture: end,
    onClickCapture(e) {
      if (moved.current || e.ctrlKey) {
        e.preventDefault();
        e.stopPropagation();
      }
      moved.current = false;
    },
  } };
}
