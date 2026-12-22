import { useEffect, useRef, useState } from "react";
import { canSwap, clamp, gridPoint, moveWidget, resizeWidget, swapWidgets } from "./grid.js";

const edgeSpeed = (p, low, high) =>
  clamp(Math.min(0, p - low - 32) + Math.max(0, p - high + 32), -16, 16);

export function useDragAndResize(board, grid, commit) {
  const gesture = useRef(null);
  const moved = useRef(false);
  const [preview, setPreview] = useState(null);

  function cancel() {
    clearTimeout(gesture.current?.timer);
    cancelAnimationFrame(gesture.current?.frame);
    gesture.current = null;
    setPreview(null);
  }

  useEffect(() => {
    const escape = e => { if (e.key === "Escape") cancel(); };
    window.addEventListener("keydown", escape);
    window.addEventListener("blur", cancel);
    window.addEventListener("resize", cancel);
    return () => {
      window.removeEventListener("keydown", escape);
      window.removeEventListener("blur", cancel);
      window.removeEventListener("resize", cancel);
      clearTimeout(gesture.current?.timer);
      cancelAnimationFrame(gesture.current?.frame);
    };
  }, [grid]);

  const point = e => gridPoint(e, board.current, grid.columns);

  function start(e, widget) {
    moved.current = false;
    if (e.button !== 0 || !e.isPrimary || widget.locked || gesture.current) return;
    if (e.pointerType === "mouse" && !e.ctrlKey) return;
    if (e.target.closest("button:not(.destination), input, a, textarea, select, [contenteditable]")) return;
    const handle = e.target.closest("[data-handle]")?.dataset.handle;
    if (e.pointerType === "touch" && !handle && !e.target.closest(".widget-heading")) return;
    (e.target.closest(".destination") ?? e.currentTarget).setPointerCapture(e.pointerId);
    gesture.current = {
      widget, handle, pointerId: e.pointerId, origin: point(e),
      x: e.clientX, y: e.clientY, grid,
    };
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
    if (drag.grid !== grid) return cancel();
    if (!drag.next && Math.hypot(e.clientX - drag.x, e.clientY - drag.y) < 5) return;
    moved.current = true;
    const { widget, handle, origin } = drag;
    const { col, row } = point(e);
    const dx = Math.round(col - origin.col);
    const dy = Math.round(row - origin.row);
    // A captured pointer can remain still at the edge of a long mobile grid.
    cancelAnimationFrame(drag.frame);
    const scroller = board.current.closest("main");
    const { left, right, top, bottom } = scroller.getBoundingClientRect();
    const sx = edgeSpeed(e.clientX, left, right);
    const sy = edgeSpeed(e.clientY, top, bottom);
    if (sx || sy) {
      drag.frame = requestAnimationFrame(() => {
        const { scrollLeft, scrollTop } = scroller;
        scroller.scrollBy(sx, sy);
        if (scrollLeft !== scroller.scrollLeft || scrollTop !== scroller.scrollTop) move(e);
      });
    }
    const target = !handle && grid.widgets.find(w => canSwap(widget, w) &&
      col >= w.col && col < w.col + w.w && row >= w.row && row < w.row + w.h);
    if (drag.target !== target) {
      clearTimeout(drag.timer);
      drag.target = target;
      if (target) drag.timer = setTimeout(finish, 1000);
    }
    drag.next = handle ? resizeWidget(widget, handle, dx, dy, grid)
      : moveWidget(widget, dx, dy, grid);
    setPreview({
      widget, handle, target, next: drag.next,
      dx: clamp(col - origin.col, -widget.col, grid.columns - widget.w - widget.col),
      dy: clamp(row - origin.row, -widget.row, grid.rows - widget.h - widget.row),
    });
  }

  function end(e) {
    if (gesture.current?.pointerId !== e.pointerId) return;
    if (e.type === "pointerup") {
      move(e);
      finish();
    } else cancel();
  }

  return { preview, start, cancel, events: {
    onPointerMove: move, onPointerUp: end, onPointerCancel: end, onLostPointerCapture: end,
    onClickCapture(e) {
      if (moved.current || e.ctrlKey) {
        e.preventDefault();
        e.stopPropagation();
      }
      moved.current = false;
    },
  } };
}
