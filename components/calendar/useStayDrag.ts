"use client";

import { useEffect, useRef, useState, type RefObject } from "react";
import { flushSync } from "react-dom";
import { findClash, nightsOf, type Clash } from "@/lib/hotel";
import { useDesk } from "@/lib/store";
import type { Day, Room, Stay } from "@/lib/types";
import { roomAt, type Placement, type TimelineLayout } from "./layout";

export type Mode = "move" | "start" | "end";

export interface Drag {
  id: string;
  mode: Mode;
  dx: number;
  dy: number;
  tilt: number;
  /** Where the booking lands if it is let go now. */
  to: Placement;
  clash: Clash | null;
  byKey: boolean;
}

/** A new booking being drawn across empty days. */
export interface Draft extends Placement {
  clash: Clash | null;
}

interface Geometry {
  layout: TimelineLayout;
  dayWidth: number;
  rowHeight: number;
  side: number;
  first: Day;
  last: Day;
  today: Day;
  rooms: Room[];
  stays: Stay[];
}

interface Press {
  stay: Stay | null;
  mode: Mode;
  /** For an empty cell. */
  roomId: string;
  day: Day;
  x: number;
  y: number;
  scrollX: number;
  scrollY: number;
  atX: number;
  atY: number;
  pointer: number;
  touch: boolean;
  moving: boolean;
  tilt: number;
  timer?: ReturnType<typeof setTimeout>;
}

const clamp = (n: number, low: number, high: number) => Math.max(low, Math.min(high, n));

const same = (a: Placement | null, b: Placement) =>
  a !== null && a.roomId === b.roomId && a.start === b.start && a.end === b.end;

const barIn = (scroller: HTMLElement | null, id: string) =>
  scroller?.querySelector<HTMLElement>(`[data-bar="${id}"]`);

export const heldTransform = (held: { dx: number; dy: number; tilt: number }) =>
  `translate(${held.dx}px, ${held.dy}px) rotate(${held.tilt}deg)`;

export const canMove = (stay: Stay) => stay.status === "booked" || stay.status === "hold" || stay.status === "in";

/**
 * Dragging for the calendar, for a mouse, a finger or the keyboard.
 * A guest who is already in the house can change rooms or leave on another day,
 * but cannot arrive on another day. A stay that has ended does not move.
 */
export function useStayDrag(
  scroller: RefObject<HTMLDivElement | null>,
  geometry: Geometry,
  { onOpen, onDraw }: { onOpen: (id: string) => void; onDraw: (placement: Placement) => void },
) {
  const [drag, setDrag] = useState<Drag | null>(null);
  const [draft, setDraft] = useState<Draft | null>(null);
  const press = useRef<Press | null>(null);

  /** Lets go: moves the booking, then glides it from where it was held. */
  const drop = (held: Drag | null) => {
    if (!held) return;
    const bar = barIn(scroller.current, held.id);
    const before = bar?.getBoundingClientRect();
    flushSync(() => {
      setDrag(null);
      useDesk.getState().moveStay(held.id, held.to);
    });
    const after = bar?.getBoundingClientRect();
    if (bar && before && after) {
      const dx = (held.mode === "end" ? 0 : before.left - after.left) || 0;
      const dy = before.top - after.top;
      if (dx || dy) {
        bar.animate([{ transform: `translate(${dx}px, ${dy}px)` }, { transform: "none" }], {
          duration: 240,
          easing: "cubic-bezier(0.2, 0.9, 0.3, 1)",
        });
      }
    }
  };

  const check = (to: Placement, id?: string) => findClash(geometry.rooms, geometry.stays, to, id);

  // The listeners below are added once. They read whatever was drawn last from here.
  const latest = useRef({ geometry, onOpen, onDraw, drag, draft, drop, check });
  useEffect(() => {
    latest.current = { geometry, onOpen, onDraw, drag, draft, drop, check };
  });

  /* ---------------------------------------------------------- pointer */

  useEffect(() => {
    const box = scroller.current;
    if (!box) return;
    let frame = 0;

    const dayAt = (clientX: number) => {
      const { side, dayWidth, first, last } = latest.current.geometry;
      const x = clientX - box.getBoundingClientRect().left - side + box.scrollLeft;
      return clamp(first + Math.floor(x / dayWidth), first, last);
    };

    const follow = () => {
      const p = press.current;
      if (!p?.moving) return;
      const { layout, dayWidth, rowHeight, today, last } = latest.current.geometry;

      if (!p.stay) {
        const day = Math.max(today, dayAt(p.atX));
        const to = { roomId: p.roomId, start: Math.min(p.day, day), end: Math.max(p.day, day) + 1 };
        if (!same(latest.current.draft, to)) setDraft({ ...to, clash: latest.current.check(to) });
        return;
      }

      const { stay } = p;
      const dx = p.atX - p.x + box.scrollLeft - p.scrollX;
      const dy = p.atY - p.y + box.scrollTop - p.scrollY;
      const shift = Math.round(dx / dayWidth);
      const nights = nightsOf(stay);
      const inside = stay.status === "in";
      const to: Placement = { roomId: stay.roomId, start: stay.start, end: stay.end };

      if (p.mode === "move") {
        to.roomId = roomAt(layout, (layout.yOf.get(stay.roomId) ?? 0) + rowHeight / 2 + dy, rowHeight);
        if (inside) {
          if (to.roomId !== stay.roomId) to.start = Math.max(stay.start, today);
        } else {
          to.start = clamp(stay.start + shift, today, last);
          to.end = to.start + nights;
        }
      } else if (p.mode === "end") {
        to.end = clamp(stay.end + shift, Math.max(stay.start + 1, today), last + 1);
      } else {
        to.start = clamp(stay.start + shift, today, stay.end - 1);
      }

      // Arrival is fixed once a guest is in the house, so the tag resists sideways.
      const held = { dx: p.mode === "move" && inside ? dx * 0.1 : dx, dy, tilt: p.tilt };

      // Between two days or rooms only this one tag moves, so nothing else is drawn again.
      const now = latest.current.drag;
      if (p.mode === "move" && now?.id === stay.id && same(now.to, to)) {
        const bar = barIn(box, stay.id);
        if (bar) bar.style.transform = heldTransform(held);
        return;
      }
      setDrag({ id: stay.id, mode: p.mode, ...held, to, clash: latest.current.check(to, stay.id), byKey: false });
    };

    /** Scrolls when a booking is held near an edge. */
    const edges = () => {
      const p = press.current;
      if (!p?.moving) {
        frame = 0;
        return;
      }
      const rect = box.getBoundingClientRect();
      const { side } = latest.current.geometry;
      const zone = 54;
      const pull = (past: number) => (past > 0 ? Math.min(18, past / 3) : 0);
      const sx = pull(p.atX - (rect.right - zone)) - pull(rect.left + side + zone - p.atX);
      const sy = p.stay && p.mode === "move" ? pull(p.atY - (rect.bottom - zone)) - pull(rect.top + 62 + zone / 2 - p.atY) : 0;
      if (sx || sy) {
        box.scrollLeft += sx;
        box.scrollTop += sy;
      }
      const settled = Math.abs(p.tilt) < 0.05;
      p.tilt = settled ? 0 : p.tilt * 0.9;
      if (sx || sy || !settled) follow();
      frame = requestAnimationFrame(edges);
    };

    const begin = () => {
      const p = press.current;
      if (!p) return;
      p.moving = true;
      document.body.style.cursor = p.stay && p.mode === "move" ? "grabbing" : "ew-resize";
      follow();
      if (!frame) frame = requestAnimationFrame(edges);
    };

    const end = () => {
      clearTimeout(press.current?.timer);
      press.current = null;
      document.body.style.cursor = "";
    };

    const down = (event: PointerEvent) => {
      if (event.button !== 0 || press.current || latest.current.drag?.byKey) return;
      const target = event.target as HTMLElement;
      const { stays, today } = latest.current.geometry;
      const touch = event.pointerType === "touch";
      const base = {
        x: event.clientX,
        y: event.clientY,
        atX: event.clientX,
        atY: event.clientY,
        scrollX: box.scrollLeft,
        scrollY: box.scrollTop,
        pointer: event.pointerId,
        touch,
        moving: false,
        tilt: 0,
      };

      const bar = target.closest<HTMLElement>("[data-bar]");
      if (bar) {
        const stay = stays.find((s) => s.id === bar.dataset.bar);
        if (!stay) return;
        press.current = {
          ...base,
          stay,
          mode: (target.dataset.grip as Mode | undefined) ?? "move",
          roomId: stay.roomId,
          day: stay.start,
        };
        if (touch && canMove(stay)) {
          press.current.timer = setTimeout(() => {
            navigator.vibrate?.(12);
            begin();
          }, 330);
        }
        return;
      }

      const row = target.closest<HTMLElement>("[data-row]");
      if (!row) return;
      const day = dayAt(event.clientX);
      if (day < today) return;
      press.current = { ...base, stay: null, mode: "end", roomId: row.dataset.row!, day };
      if (!touch) event.preventDefault();
    };

    const move = (event: PointerEvent) => {
      const p = press.current;
      if (!p || event.pointerId !== p.pointer) return;
      p.tilt = clamp(p.tilt * 0.7 + (event.clientX - p.atX) * 0.12, -3.5, 3.5);
      p.atX = event.clientX;
      p.atY = event.clientY;
      if (p.moving) {
        follow();
        return;
      }
      const distance = Math.hypot(p.atX - p.x, p.atY - p.y);
      if (p.touch) {
        if (distance > 9) end();
      } else if (distance > 4 && (!p.stay || canMove(p.stay))) {
        begin();
      }
    };

    const up = (event: PointerEvent) => {
      const p = press.current;
      if (!p || event.pointerId !== p.pointer) return;
      const { moving, stay } = p;
      const placement = { roomId: p.roomId, start: p.day, end: p.day + 1 };
      end();

      if (stay) {
        if (moving) latest.current.drop(latest.current.drag);
        else latest.current.onOpen(stay.id);
        return;
      }
      const drawn = latest.current.draft;
      setDraft(null);
      const to = moving && drawn ? { roomId: drawn.roomId, start: drawn.start, end: drawn.end } : placement;
      latest.current.onDraw(to);
    };

    const cancel = () => {
      if (!press.current) return;
      end();
      setDrag(null);
      setDraft(null);
    };
    const escape = (event: KeyboardEvent) => {
      if (event.key === "Escape" && press.current?.moving) cancel();
    };
    // A finger that is holding a booking must not scroll the page as well.
    const hold = (event: TouchEvent) => {
      if (press.current?.moving) event.preventDefault();
    };
    const noMenu = (event: Event) => {
      if (press.current?.touch) event.preventDefault();
    };

    box.addEventListener("pointerdown", down);
    box.addEventListener("touchmove", hold, { passive: false });
    box.addEventListener("contextmenu", noMenu);
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", up);
    window.addEventListener("pointercancel", cancel);
    window.addEventListener("keydown", escape);
    return () => {
      cancelAnimationFrame(frame);
      end();
      box.removeEventListener("pointerdown", down);
      box.removeEventListener("touchmove", hold);
      box.removeEventListener("contextmenu", noMenu);
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", up);
      window.removeEventListener("pointercancel", cancel);
      window.removeEventListener("keydown", escape);
    };
  }, [scroller]);

  /* --------------------------------------------------------- keyboard */

  const pickUp = (stay: Stay) => {
    setDrag({
      id: stay.id,
      mode: "move",
      dx: 0,
      dy: 0,
      tilt: 0,
      to: { roomId: stay.roomId, start: stay.start, end: stay.end },
      clash: null,
      byKey: true,
    });
  };

  /** Moves a booking picked up with the space bar. Returns true if the key was used. */
  const steer = (key: string, shift: boolean) => {
    if (!drag?.byKey) return false;
    const { layout, today, last, stays } = geometry;
    const stay = stays.find((s) => s.id === drag.id);
    if (!stay) return false;
    const inside = stay.status === "in";
    const to = { ...drag.to };
    const step = { ArrowLeft: -1, ArrowRight: 1 }[key];

    if (step && shift) {
      to.end = clamp(to.end + step, Math.max(to.start + 1, today), last + 1);
    } else if (step && !inside) {
      const start = clamp(to.start + step, today, last);
      to.end += start - to.start;
      to.start = start;
    } else if (key === "ArrowUp" || key === "ArrowDown") {
      const index = layout.rows.findIndex((r) => r.room.id === to.roomId);
      const next = layout.rows[index + (key === "ArrowUp" ? -1 : 1)];
      if (next) to.roomId = next.room.id;
      if (inside) to.start = to.roomId === stay.roomId ? stay.start : Math.max(stay.start, today);
    } else if (key === "Enter" || key === " ") {
      drop(drag);
      return true;
    } else if (key === "Escape") {
      setDrag(null);
      return true;
    } else {
      return step !== undefined;
    }
    setDrag({ ...drag, to, clash: check(to, stay.id) });
    return true;
  };

  return { drag, draft, pickUp, steer, letGo: () => setDrag((d) => (d?.byKey ? null : d)) };
}
