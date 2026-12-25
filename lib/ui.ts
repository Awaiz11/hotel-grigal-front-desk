"use client";

import { create } from "zustand";
import type { Day, Tone } from "./types";

export type Panel =
  | { type: "room"; id: string }
  | { type: "stay"; id: string }
  | { type: "guest"; id: string }
  | { type: "new-stay"; roomId?: string; start?: Day; end?: Day; guestId?: string }
  | { type: "guest-form"; id?: string }
  | { type: "room-form"; id?: string };

export interface Toast {
  id: number;
  message: string;
  kind: "done" | "problem";
  undo?: () => void;
}

/** A key travelling between the board and a guest. */
export interface Flight {
  id: number;
  roomId: string;
  from: DOMRect;
  to: DOMRect;
  fromTone: Tone;
  toTone: Tone;
}

interface UiState {
  /** Panels stack, so closing a guest opened from a booking returns to the booking. */
  panels: Panel[];
  openPanel: (panel: Panel) => void;
  replacePanel: (panel: Panel) => void;
  backPanel: () => void;
  closePanels: () => void;

  toasts: Toast[];
  toast: (message: string, undo?: () => void, kind?: Toast["kind"]) => void;
  dismissToast: (id: number) => void;

  searching: boolean;
  setSearching: (open: boolean) => void;

  flights: Flight[];
  /** Rooms whose key is in the air and should not be drawn anywhere else. */
  airborne: string[];
  lift: (roomId: string) => void;
  fly: (flight: Omit<Flight, "id">) => void;
  land: (flight: Flight) => void;

  /** The lacquer that carries the sign-in screen over to the key board. */
  curtain: DOMRect | null;
  setCurtain: (rect: DOMRect | null) => void;
}

let serial = 0;

export const useUi = create<UiState>((set) => ({
  panels: [],
  openPanel: (panel) => set((s) => ({ panels: [...s.panels, panel], searching: false })),
  replacePanel: (panel) => set((s) => ({ panels: [...s.panels.slice(0, -1), panel] })),
  backPanel: () => set((s) => ({ panels: s.panels.slice(0, -1) })),
  closePanels: () => set({ panels: [] }),

  toasts: [],
  toast: (message, undo, kind = "done") =>
    set((s) => ({
      // Only the newest change can be undone, so an older toast never rewinds past it.
      toasts: [
        ...(undo ? s.toasts.map((t) => ({ ...t, undo: undefined })) : s.toasts).slice(-1),
        { id: ++serial, message, undo, kind },
      ],
    })),
  dismissToast: (id) => set((s) => ({ toasts: s.toasts.filter((t) => t.id !== id) })),

  searching: false,
  setSearching: (searching) => set({ searching }),

  flights: [],
  airborne: [],
  lift: (roomId) => set((s) => ({ airborne: [...s.airborne, roomId] })),
  fly: (flight) => set((s) => ({ flights: [...s.flights, { ...flight, id: ++serial }] })),
  land: (flight) =>
    set((s) => ({
      flights: s.flights.filter((f) => f.id !== flight.id),
      airborne: s.airborne.filter((id) => id !== flight.roomId),
    })),

  curtain: null,
  setCurtain: (curtain) => set({ curtain }),
}));
