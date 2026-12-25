/** Questions the interface asks about the hotel. Pure functions, no state. */
import { archivedTakings, PAST_DAYS } from "./seed";
import type { Day, Guest, Room, RoomKind, RoomState, Stay, Tone } from "./types";

export const ROOM_KINDS: RoomKind[] = ["Single", "Double", "Sea view", "Family", "Suite"];

export const STATE_LABEL: Record<Tone, string> = {
  free: "Free",
  arriving: "Arriving",
  in: "In house",
  leaving: "Leaving",
  dirty: "Needs cleaning",
  closed: "Closed",
  booked: "Booked",
  left: "Left",
  hold: "On hold",
};

/** Order used wherever states are listed. */
export const ROOM_STATES: RoomState[] = ["free", "arriving", "in", "leaving", "dirty", "closed"];

export const nightsOf = (stay: Pick<Stay, "start" | "end">) => stay.end - stay.start;

export const isActive = (stay: Stay) => stay.status !== "cancelled";

export const coversNight = (stay: Stay, day: Day) =>
  isActive(stay) && stay.start <= day && stay.end > day;

export function guestInRoom(stays: Stay[], roomId: string) {
  return stays.find((s) => s.roomId === roomId && s.status === "in");
}

export function arrivalFor(stays: Stay[], roomId: string, day: Day) {
  return stays.find(
    (s) => s.roomId === roomId && s.start === day && (s.status === "booked" || s.status === "hold"),
  );
}

export function roomState(room: Room, stays: Stay[], today: Day): RoomState {
  const inside = guestInRoom(stays, room.id);
  if (inside) return inside.end <= today ? "leaving" : "in";
  if (room.closed) return "closed";
  if (!room.clean) return "dirty";
  if (arrivalFor(stays, room.id, today)) return "arriving";
  return "free";
}

export function stayTone(stay: Stay, today: Day): Tone {
  if (stay.status === "in") return stay.end <= today ? "leaving" : "in";
  if (stay.status === "left") return "left";
  if (stay.status === "hold") return "hold";
  return stay.start <= today ? "arriving" : "booked";
}

export function stayLabel(stay: Stay, today: Day) {
  if (stay.status === "booked") return stay.start <= today ? "Arriving today" : "Booked";
  if (stay.status === "in") return stay.end <= today ? "Leaving today" : "In house";
  if (stay.status === "cancelled") return "Cancelled";
  return STATE_LABEL[stayTone(stay, today)];
}

/** Rooms you could still sell for the night of `day`. */
export function freeRooms(rooms: Room[], stays: Stay[], day: Day) {
  const taken = new Set(stays.filter((s) => coversNight(s, day)).map((s) => s.roomId));
  return rooms.filter((r) => !taken.has(r.id) && !(r.closed && r.closed.until > day));
}

export function soldRooms(stays: Stay[], day: Day) {
  return stays.reduce((n, s) => n + (coversNight(s, day) ? 1 : 0), 0);
}

export interface Clash {
  by: "stay" | "closed";
  stay?: Stay;
  until: Day;
  from: Day;
}

/** The first thing in the way of putting a booking in a room, if any. */
export function findClash(
  rooms: Room[],
  stays: Stay[],
  target: { roomId: string; start: Day; end: Day },
  ignoreId?: string,
): Clash | null {
  const blocking = stays.find(
    (s) =>
      s.id !== ignoreId &&
      isActive(s) &&
      s.roomId === target.roomId &&
      s.start < target.end &&
      s.end > target.start,
  );
  if (blocking) return { by: "stay", stay: blocking, from: blocking.start, until: blocking.end };
  const room = rooms.find((r) => r.id === target.roomId);
  if (room?.closed && room.closed.until > target.start) {
    return { by: "closed", from: target.start, until: room.closed.until };
  }
  return null;
}

/* ------------------------------------------------------------------ money */

export function bill(stay: Stay) {
  const room = stay.rate * nightsOf(stay);
  const extras = stay.extras.reduce((sum, e) => sum + e.amount, 0);
  const total = room + extras;
  return { room, extras, total, due: Math.max(0, total - stay.paid) };
}

/** Room takings for one night. */
export function takingsFor(stays: Stay[], day: Day, today: Day) {
  if (day < today - PAST_DAYS) return archivedTakings(day);
  return stays.reduce((sum, s) => sum + (coversNight(s, day) ? s.rate : 0), 0);
}

/* ----------------------------------------------------------------- guests */

export interface GuestSummary {
  guest: Guest;
  stays: Stay[];
  inHouse?: Stay;
  next?: Stay;
  last?: Stay;
  nights: number;
  spent: number;
}

export function summariseGuests(guests: Guest[], stays: Stay[]): GuestSummary[] {
  const byGuest = new Map<string, Stay[]>();
  for (const stay of stays) {
    if (!isActive(stay)) continue;
    const list = byGuest.get(stay.guestId);
    if (list) list.push(stay);
    else byGuest.set(stay.guestId, [stay]);
  }
  return guests.map((guest) => {
    const own = (byGuest.get(guest.id) ?? []).sort((a, b) => a.start - b.start);
    const past = own.filter((s) => s.status === "left");
    const inHouse = own.find((s) => s.status === "in");
    return {
      guest,
      stays: own,
      inHouse,
      next: own.find((s) => s.status === "booked" || s.status === "hold"),
      last: past.at(-1),
      nights: own.filter((s) => s.status === "left" || s.status === "in").reduce((n, s) => n + nightsOf(s), 0),
      spent: own.reduce((sum, s) => sum + (s.status === "left" || s.status === "in" ? s.paid : 0), 0),
    };
  });
}
