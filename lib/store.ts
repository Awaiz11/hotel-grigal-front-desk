"use client";

import { create } from "zustand";
import { currentDay, dateRange, longDate } from "./dates";
import { count, euro } from "./format";
import { bill, findClash, nightsOf } from "./hotel";
import { buildHotel } from "./seed";
import { useUi } from "./ui";
import type { Day, Guest, HandoverNote, HotelData, Room, Stay } from "./types";

const STORAGE_KEY = "grigal-desk-v1";

interface DeskState extends HotelData {
  ready: boolean;
  today: Day;

  /** Loads the hotel, or loads it again when a new day has begun. */
  open: () => void;
  reset: () => void;

  checkIn: (stayId: string) => void;
  checkOut: (stayId: string) => void;
  takePayment: (stayId: string) => void;
  moveStay: (stayId: string, to: { roomId: string; start: Day; end: Day }) => boolean;
  cancelStay: (stayId: string) => void;
  confirmHold: (stayId: string) => void;
  addStay: (stay: Omit<Stay, "id">) => string;
  setStayNote: (stayId: string, note: string) => void;

  markClean: (roomId: string) => void;
  markDirty: (roomId: string) => void;
  closeRoom: (roomId: string, reason: string, until: Day) => boolean;
  reopenRoom: (roomId: string) => void;
  saveRoom: (room: Room, isNew: boolean) => void;

  saveGuest: (guest: Omit<Guest, "id"> & { id?: string }, quiet?: boolean) => string;

  addNote: (text: string) => void;
  toggleNote: (id: string) => void;
}

const nextId = (prefix: string, list: { id: string }[]) => {
  const highest = list.reduce((max, item) => Math.max(max, Number(item.id.slice(1)) || 0), 0);
  return `${prefix}${String(highest + 1).padStart(3, "0")}`;
};

export const useDesk = create<DeskState>((set, get) => {
  const guestName = (stay: Stay) => get().guests.find((g) => g.id === stay.guestId)?.name ?? "Guest";
  const stay = (id: string) => get().stays.find((s) => s.id === id)!;

  /** Applies a change and shows what happened, with a way back. */
  const change = (patch: Partial<HotelData>, message: string) => {
    const { rooms, guests, stays, notes } = get();
    set(patch);
    useUi.getState().toast(message, () => set({ rooms, guests, stays, notes }));
  };

  const patchStay = (id: string, patch: Partial<Stay>) =>
    get().stays.map((s) => (s.id === id ? { ...s, ...patch } : s));
  const patchRoom = (id: string, patch: Partial<Room>) =>
    get().rooms.map((r) => (r.id === id ? { ...r, ...patch } : r));

  return {
    ready: false,
    today: 0,
    rooms: [],
    guests: [],
    stays: [],
    notes: [],

    open: () => {
      const today = currentDay();
      if (get().ready && get().today === today) return;
      set({ ...(readSaved(today) ?? buildHotel(today)), today, ready: true });
    },

    reset: () => {
      const today = currentDay();
      set({ ...buildHotel(today), today, ready: true });
      useUi.getState().toast("The demo is back to how it started");
    },

    checkIn: (id) => {
      const s = stay(id);
      change({ stays: patchStay(id, { status: "in" }) }, `${guestName(s)} has the key to ${s.roomId}`);
    },

    checkOut: (id) => {
      const s = stay(id);
      const { today } = get();
      const end = Math.max(s.start + 1, Math.min(s.end, today));
      const { due } = bill({ ...s, end });
      change(
        {
          stays: patchStay(id, { status: "left", end, paid: s.paid + due }),
          rooms: patchRoom(s.roomId, { clean: false }),
        },
        due > 0
          ? `Took ${euro(due)}. ${guestName(s)} has checked out of ${s.roomId}`
          : `${guestName(s)} has checked out of ${s.roomId}`,
      );
    },

    takePayment: (id) => {
      const s = stay(id);
      const { due, total } = bill(s);
      change({ stays: patchStay(id, { paid: total }) }, `Took ${euro(due)} from ${guestName(s)}`);
    },

    moveStay: (id, to) => {
      const s = stay(id);
      if (s.roomId === to.roomId && s.start === to.start && s.end === to.end) return true;
      const { rooms, stays, today } = get();
      const { toast } = useUi.getState();
      const name = guestName(s);
      const roomChanged = s.roomId !== to.roomId;
      // Someone already in the house changes rooms from tonight, not back in time.
      const changesTonight = roomChanged && s.status === "in" && s.start < today;
      const start = changesTonight ? today : to.start;

      if (start >= to.end) {
        toast(`${name} leaves today. Add a night before changing the room`, undefined, "problem");
        return false;
      }
      const clash = findClash(rooms, stays, { ...to, start }, id);
      if (clash) {
        toast(
          clash.by === "closed"
            ? `Room ${to.roomId} is closed until ${longDate(clash.until)}`
            : `Room ${to.roomId} is taken by ${guestName(clash.stay!)}, ${dateRange(clash.from, clash.until)}`,
          undefined,
          "problem",
        );
        return false;
      }

      if (changesTonight) {
        const spent = s.rate * (today - s.start);
        const before: Stay = {
          ...s,
          id: nextId("s", stays),
          end: today,
          status: "left",
          extras: [],
          paid: spent,
          note: `Moved to ${to.roomId}.`,
        };
        const after = { ...to, start: today, paid: Math.max(0, s.paid - spent) };
        change(
          { stays: [...patchStay(id, after), before], rooms: patchRoom(s.roomId, { clean: false }) },
          `${name} moves to ${to.roomId} from tonight. ${s.roomId} needs cleaning`,
        );
        return true;
      }

      const nights = to.end - to.start;
      change(
        { stays: patchStay(id, to) },
        nights !== nightsOf(s)
          ? `${name} now stays ${count(nights, "night")}, ${dateRange(to.start, to.end)}`
          : roomChanged && s.start === to.start
            ? `Moved ${name} to ${to.roomId}. The rate stays at ${euro(s.rate)}`
            : `Moved ${name} to ${roomChanged ? `${to.roomId}, ` : ""}${dateRange(to.start, to.end)}`,
      );
      return true;
    },

    cancelStay: (id) => {
      const s = stay(id);
      change({ stays: patchStay(id, { status: "cancelled" }) }, `Cancelled the booking for ${guestName(s)}`);
    },

    confirmHold: (id) => {
      const s = stay(id);
      change({ stays: patchStay(id, { status: "booked", paid: s.rate }) }, `Confirmed ${guestName(s)} in ${s.roomId}`);
    },

    addStay: (draft) => {
      const id = nextId("s", get().stays);
      const created: Stay = { ...draft, id };
      change(
        { stays: [...get().stays, created] },
        `${draft.status === "hold" ? "Holding" : "Booked"} ${draft.roomId} for ${guestName(created)}`,
      );
      return id;
    },

    setStayNote: (id, note) => set({ stays: patchStay(id, { note }) }),

    markClean: (id) => change({ rooms: patchRoom(id, { clean: true }) }, `Room ${id} is clean`),
    markDirty: (id) => change({ rooms: patchRoom(id, { clean: false }) }, `Room ${id} needs cleaning`),
    closeRoom: (id, reason, until) => {
      const { rooms, stays, today } = get();
      const clash = findClash(rooms, stays, { roomId: id, start: today, end: until });
      if (clash?.stay) {
        useUi.getState().toast(
          `${guestName(clash.stay)} has ${id} from ${longDate(clash.from)}. Move that booking first`,
          undefined,
          "problem",
        );
        return false;
      }
      change({ rooms: patchRoom(id, { closed: { reason, from: today, until } }) }, `Closed room ${id}`);
      return true;
    },
    reopenRoom: (id) => change({ rooms: patchRoom(id, { closed: undefined }) }, `Room ${id} is open again`),

    saveRoom: (room, isNew) => {
      const rooms = isNew
        ? [...get().rooms, room].sort((a, b) => a.id.localeCompare(b.id))
        : get().rooms.map((r) => (r.id === room.id ? room : r));
      change({ rooms }, isNew ? `Added room ${room.id}` : `Saved room ${room.id}`);
    },

    saveGuest: (draft, quiet) => {
      const id = draft.id ?? nextId("g", get().guests);
      const guest: Guest = { ...draft, id };
      const guests = draft.id
        ? get().guests.map((g) => (g.id === id ? guest : g))
        : [...get().guests, guest];
      if (quiet) set({ guests });
      else change({ guests }, draft.id ? `Saved ${guest.name}` : `Added ${guest.name}`);
      return id;
    },

    addNote: (text) => {
      const note: HandoverNote = { id: nextId("n", get().notes), text, done: false };
      set({ notes: [note, ...get().notes] });
    },
    toggleNote: (id) =>
      set({ notes: get().notes.map((n) => (n.id === id ? { ...n, done: !n.done } : n)) }),
  };
});

/* ------------------------------------------------------------- this browser */

/** Changes stay in this browser until the end of the day, then the demo starts fresh. */
function readSaved(today: Day): HotelData | null {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const saved = JSON.parse(raw) as HotelData & { today: Day };
    if (saved.today !== today || !Array.isArray(saved.stays)) return null;
    const { rooms, guests, stays, notes } = saved;
    return { rooms, guests, stays, notes };
  } catch {
    return null;
  }
}

if (typeof window !== "undefined") {
  let timer: ReturnType<typeof setTimeout>;
  useDesk.subscribe((state) => {
    if (!state.ready) return;
    clearTimeout(timer);
    timer = setTimeout(() => {
      try {
        const { rooms, guests, stays, notes, today } = useDesk.getState();
        window.localStorage.setItem(STORAGE_KEY, JSON.stringify({ rooms, guests, stays, notes, today }));
      } catch {
        // Private windows can refuse storage. The desk works without it.
      }
    }, 300);
  });
}
