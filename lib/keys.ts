"use client";

import { useDesk } from "./store";
import { useUi } from "./ui";
import type { Stay } from "./types";

export const KEY_LANDED = "grigal:key-landed";

const boxOf = (selector: string) =>
  document.querySelector(selector)?.getBoundingClientRect();

const isStill = () => matchMedia("(prefers-reduced-motion: reduce)").matches;

/** Check a guest in: their key leaves the board and lands in their row. */
export function giveKey(stay: Stay) {
  const from = boxOf(`[data-spot="${stay.roomId}"]`);
  const to = boxOf(`[data-slot="${stay.id}"]`);
  const ui = useUi.getState();
  const flies = from && to && !isStill();

  if (flies) ui.lift(stay.roomId);
  useDesk.getState().checkIn(stay.id);
  if (flies) ui.fly({ roomId: stay.roomId, from, to, fromTone: "arriving", toTone: "in" });
}

/** Check a guest out: the key goes back on its hook, and the room needs cleaning. */
export function returnKey(stay: Stay) {
  const from = boxOf(`[data-slot="${stay.id}"]`);
  const to = boxOf(`[data-spot="${stay.roomId}"]`);
  const ui = useUi.getState();
  const flies = from && to && !isStill();

  if (flies) ui.lift(stay.roomId);
  useDesk.getState().checkOut(stay.id);
  if (flies) ui.fly({ roomId: stay.roomId, from, to, fromTone: "leaving", toTone: "dirty" });
}
