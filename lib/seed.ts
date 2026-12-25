/**
 * Hotel Grigal is an invented hotel. Every guest, booking and price below is
 * made up, and everything is placed relative to today, so the desk always opens
 * on a normal working day.
 */
import { isWeekend } from "./dates";
import { searchable } from "./format";
import type {
  Day,
  Extra,
  Floor,
  Guest,
  HandoverNote,
  HotelData,
  Room,
  RoomKind,
  Source,
  Stay,
} from "./types";

export const PAST_DAYS = 14;
export const FUTURE_DAYS = 45;

/** Small seeded random generator, so every visit starts from the same hotel. */
function randomFrom(seed: number) {
  let state = seed;
  return () => {
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4_294_967_296;
  };
}

/* ------------------------------------------------------------------ rooms */

const BY_DOOR: Record<
  number,
  { kind: RoomKind; beds: string; sleeps: number; side: Room["side"]; rate: number }
> = {
  1: { kind: "Family", beds: "One double, two singles", sleeps: 4, side: "Sea", rate: 172 },
  2: { kind: "Sea view", beds: "One double", sleeps: 2, side: "Sea", rate: 138 },
  3: { kind: "Sea view", beds: "One double", sleeps: 2, side: "Sea", rate: 138 },
  4: { kind: "Sea view", beds: "Two singles", sleeps: 2, side: "Sea", rate: 138 },
  5: { kind: "Sea view", beds: "One double, one sofa bed", sleeps: 3, side: "Sea", rate: 148 },
  6: { kind: "Double", beds: "One double", sleeps: 2, side: "Street", rate: 104 },
  7: { kind: "Single", beds: "One single", sleeps: 1, side: "Street", rate: 78 },
  8: { kind: "Double", beds: "Two singles", sleeps: 2, side: "Street", rate: 104 },
};

function buildRooms(today: Day): Room[] {
  const rooms: Room[] = [];
  for (const floor of [1, 2, 3] as Floor[]) {
    for (let door = 1; door <= 8; door++) {
      const spec = BY_DOOR[door];
      rooms.push({
        id: `${floor}0${door}`,
        floor,
        ...spec,
        rate: spec.rate + (floor - 1) * 4,
        clean: true,
      });
    }
  }
  for (let door = 1; door <= 4; door++) {
    rooms.push({
      id: `40${door}`,
      floor: 4,
      kind: "Suite",
      beds: door === 2 ? "One king, two singles" : "One king",
      sleeps: door === 2 ? 4 : 2,
      side: "Sea",
      rate: door === 2 ? 268 : 245,
      clean: true,
    });
  }
  const room = (id: string) => rooms.find((r) => r.id === id)!;
  room("208").closed = { reason: "New shower tray", from: today - 1, until: today + 3 };
  room("107").clean = false;
  room("404").clean = false;
  return rooms;
}

/* ----------------------------------------------------------------- guests */

const PEOPLE: [country: string, dial: string, first: string, last: string][] = [
  ["Malta", "+356", "Marija Karmenu Luke Martina Josef", "Borġ Zahra Spiteri Micallef Attard"],
  ["Italy", "+39", "Chiara Paolo Giulia Davide Serena Elio", "Fontana Bassi Moretti Greco Valente Serra"],
  ["United Kingdom", "+44", "Callum Beatrice Imran Grace Tom Nadia", "Reid Lowe Hadley Okafor Marsh Bevan"],
  ["Germany", "+49", "Lukas Anja Miriam Felix Katrin Moritz", "Brandt Keller Engel Hartung Lorenz Busch"],
  ["France", "+33", "Inès Baptiste Margaux Hugo Agathe", "Marchand Giraud Perrin Colin Lemaire"],
  ["Spain", "+34", "Javier Nuria Álvaro", "Molina Serrano Vidal"],
  ["Netherlands", "+31", "Pieter Femke Joost", "Kuiper Mulder Visser"],
  ["Sweden", "+46", "Elin Oskar Maja", "Sjöberg Lindqvist Nyström"],
  ["Denmark", "+45", "Freja Mads", "Kjær Lund"],
  ["Norway", "+47", "Sindre Astrid", "Haugen Dahl"],
  ["Finland", "+358", "Aino Eero", "Lehtonen Korhonen"],
  ["Poland", "+48", "Łukasz Marta Kacper", "Wójcik Mazur Dudek"],
  ["Ireland", "+353", "Niamh Declan Orla", "Keane Nolan Brennan"],
  ["Pakistan", "+92", "Bilal Hamza Ayesha Zain", "Ahmed Sheikh Malik Raza"],
  ["India", "+91", "Arjun Meera Rohan", "Mehta Iyer Kapoor"],
  ["Lebanon", "+961", "Omar Noor Rami", "Mansour Khoury Nassar"],
  ["Türkiye", "+90", "Deniz Elif Emre", "Aydın Koç Demir"],
  ["Greece", "+30", "Nikos Danae", "Georgiou Economou"],
  ["Cyprus", "+357", "Andreas Maria", "Loizou Christou Nicolaou"],
  ["United States", "+1", "Maya Tessa Marcus", "Thompson Whitaker Greene"],
  ["Canada", "+1", "Claire Noah", "Beaulieu Fraser Tremblay"],
  ["Japan", "+81", "Yuto Aiko", "Fujita Ishida"],
  ["South Korea", "+82", "Jiwoo Minjun", "Park Choi"],
  ["Australia", "+61", "Ruby Angus", "Callahan Boyd Fletcher"],
  ["Portugal", "+351", "Inês Tiago", "Carvalho Antunes Freitas"],
  ["Egypt", "+20", "Nour Karim", "Farag Shafik"],
  ["Hungary", "+36", "Réka Bence", "Szabó Varga"],
  ["Sri Lanka", "+94", "Dilani Kasun", "Perera Fernando"],
];

const GUEST_NOTES = [
  "Asks for a room away from the lift.",
  "Prefers foam pillows.",
  "Takes breakfast early, before seven.",
  "Usually books by phone.",
  "Travels with a folding bicycle.",
  "Likes the same room as last time.",
  "Vegetarian breakfast.",
];

/** The people at the desk today, by room. */
interface Role {
  name: string;
  country: string;
  dial: string;
  note?: string;
  adults?: number;
  children?: number;
  source?: Source;
}

interface Scene {
  staying?: Role & { since: number; left: number; due?: boolean; stayNote?: string };
  leaving?: Role & { since: number; due?: boolean; stayNote?: string };
  gone?: Role & { since: number };
  arriving?: Role & { nights: number; at: string; stayNote?: string };
  /** Days from today to the next booking in this room. */
  nextIn: number;
}

const TODAY_BY_ROOM: Record<string, Scene> = {
  "101": { staying: { name: "Ġorġ Farrugia", country: "Malta", dial: "+356", children: 2, since: 2, left: 3, stayNote: "Cot in the room." }, nextIn: 4 },
  "102": { arriving: { name: "Elena Vella", country: "Malta", dial: "+356", note: "Stays every winter. Likes 102 or 202.", nights: 4, at: "13:30", source: "Phone" }, nextIn: 5 },
  "103": {
    leaving: { name: "Anders Holm", country: "Denmark", dial: "+45", since: 3, due: true },
    arriving: { name: "Rafael Couto", country: "Brazil", dial: "+55", nights: 2, at: "16:00" },
    nextIn: 2,
  },
  "104": { staying: { name: "Hannah Whitlock", country: "United Kingdom", dial: "+44", since: 1, left: 2 }, nextIn: 2 },
  "105": { nextIn: 2 },
  "106": { staying: { name: "Jonas Vogt", country: "Germany", dial: "+49", since: 4, left: 1, adults: 1 }, nextIn: 3 },
  "107": { gone: { name: "Tereza Nováková", country: "Czechia", dial: "+420", adults: 1, since: 2 }, nextIn: 1 },
  "108": { leaving: { name: "Zofia Nowak", country: "Poland", dial: "+48", since: 2, due: true }, nextIn: 1 },
  "201": {
    leaving: { name: "Lucía Ortega", country: "Spain", dial: "+34", children: 1, since: 5 },
    arriving: { name: "Priya Nair", country: "United Kingdom", dial: "+44", children: 2, nights: 3, at: "17:20", stayNote: "Two extra towels, please." },
    nextIn: 4,
  },
  "202": { staying: { name: "Camille Roussel", country: "France", dial: "+33", since: 1, left: 4, due: true }, nextIn: 4 },
  "203": { staying: { name: "Sanne de Wit", country: "Netherlands", dial: "+31", since: 3, left: 2 }, nextIn: 3 },
  "204": { arriving: { name: "Théo Lambert", country: "France", dial: "+33", nights: 3, at: "14:15" }, nextIn: 3 },
  "205": {
    leaving: { name: "Owen Pryce", country: "United Kingdom", dial: "+44", since: 2, due: true, note: "Asks for a late check-out most times." },
    arriving: { name: "Aoife Brennan", country: "Ireland", dial: "+353", nights: 5, at: "19:40", stayNote: "Coming by the late ferry from Gozo." },
    nextIn: 6,
  },
  "206": { nextIn: 1 },
  "207": { staying: { name: "Kenji Sato", country: "Japan", dial: "+81", adults: 1, since: 2, left: 5 }, nextIn: 5 },
  "208": { nextIn: 4 },
  "301": { staying: { name: "Sana Qureshi", country: "Pakistan", dial: "+92", children: 2, since: 1, left: 6 }, nextIn: 7 },
  "302": { nextIn: 3 },
  "303": { staying: { name: "Matteo Rinaldi", country: "Italy", dial: "+39", since: 2, left: 1 }, nextIn: 1 },
  "304": { leaving: { name: "Eleni Markou", country: "Greece", dial: "+30", since: 4 }, nextIn: 2 },
  "305": { staying: { name: "Ingrid Solberg", country: "Norway", dial: "+47", since: 6, left: 2, due: true }, nextIn: 3 },
  "306": { arriving: { name: "Haruka Mori", country: "Japan", dial: "+81", nights: 2, at: "15:00" }, nextIn: 2 },
  "307": { nextIn: 1 },
  "308": { staying: { name: "Cian Doyle", country: "Ireland", dial: "+353", since: 1, left: 3 }, nextIn: 3 },
  "401": { staying: { name: "Layla Haddad", country: "Lebanon", dial: "+961", since: 2, left: 3, note: "Anniversary trip. Flowers in the room." }, nextIn: 5 },
  "402": { arriving: { name: "Daniel Ortiz", country: "United States", dial: "+1", children: 1, nights: 6, at: "15:45", source: "Website" }, nextIn: 8 },
  "403": { nextIn: 4 },
  "404": { gone: { name: "Wanjiru Kamau", country: "Kenya", dial: "+254", since: 3 }, nextIn: 2 },
};

/* ----------------------------------------------------------------- stays */

const SOURCES: Source[] = ["Website", "Website", "Website", "Agency", "Agency", "Phone", "Email", "Walk-in"];

const STAY_LENGTHS = [1, 1, 2, 2, 2, 2, 3, 3, 3, 3, 4, 4, 5, 7];

export function buildHotel(today: Day): HotelData {
  const random = randomFrom(2604);
  const pick = <T,>(list: readonly T[]) => list[Math.floor(random() * list.length)];

  const rooms = buildRooms(today);
  const guests: Guest[] = [];
  const stays: Stay[] = [];

  const addGuest = (name: string, country: string, dial: string, note = "") => {
    const id = `g${String(guests.length + 1).padStart(3, "0")}`;
    const [first, ...rest] = searchable(name).split(" ");
    guests.push({
      id,
      name,
      country,
      note,
      email: `${first}.${rest.join("").replace(/[^a-z]/g, "")}@example.com`,
      phone: `${dial} 555 ${String(1000 + Math.floor(random() * 8999))}`,
    });
    return id;
  };

  // Everyone else who has stayed or will stay, in a shuffled queue.
  const crowd: [string, string, string][] = PEOPLE.flatMap(([country, dial, first, last]) =>
    first
      .split(" ")
      .flatMap((f) => last.split(" ").map((l): [string, string, string] => [`${f} ${l}`, country, dial])),
  );
  for (let i = crowd.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [crowd[i], crowd[j]] = [crowd[j], crowd[i]];
  }

  const isAway = (guestId: string, start: Day, end: Day) =>
    stays.every((s) => s.guestId !== guestId || s.end <= start || s.start >= end);

  const someGuest = (start: Day, end: Day) => {
    const returning = guests.length > 30 && random() < 0.1 ? pick(guests) : undefined;
    if (returning && isAway(returning.id, start - 5, end + 5)) return returning.id;
    const next = crowd.pop();
    if (next) return addGuest(...next, random() < 0.2 ? pick(GUEST_NOTES) : "");
    return guests.find((g) => isAway(g.id, start - 5, end + 5))!.id;
  };

  const addStay = (
    room: Room,
    guestId: string,
    start: Day,
    end: Day,
    status: Stay["status"],
    more: Partial<Stay> & { due?: boolean } = {},
  ) => {
    const { due, ...rest } = more;
    const nights = end - start;
    const source = rest.source ?? pick(SOURCES);
    const adults = rest.adults ?? Math.min(room.sleeps, room.kind === "Single" ? 1 : random() < 0.25 ? 1 : 2);
    const children = rest.children ?? (room.sleeps > 2 && random() < 0.5 ? 1 + Math.floor(random() * 2) : 0);
    const rate = Math.round(room.rate * (source === "Agency" ? 1.06 : 1));

    const extras: Extra[] = [];
    if (status === "in" || status === "left") {
      if (due || random() < 0.7) extras.push({ label: "Breakfast", amount: 12 * adults * Math.min(nights, 4) });
      if (due || random() < 0.45) extras.push({ label: "Bar", amount: 14 + Math.floor(random() * 9) * 4 });
      if (random() < 0.25) extras.push({ label: "Parking", amount: 15 * nights });
      if (random() < 0.12) extras.push({ label: "Laundry", amount: 18 });
    }
    const roomTotal = rate * nights;
    const total = roomTotal + extras.reduce((sum, e) => sum + e.amount, 0);
    const paid =
      status === "left"
        ? total
        : status === "in"
          ? due
            ? roomTotal
            : total
          : status === "hold"
            ? 0
            : source === "Agency"
              ? roomTotal
              : rate;

    stays.push({
      id: `s${String(stays.length + 1).padStart(3, "0")}`,
      guestId,
      roomId: room.id,
      start,
      end,
      status,
      adults,
      children: Math.min(children, Math.max(0, room.sleeps - adults)),
      source,
      rate,
      extras,
      paid,
      arrives: rest.arrives,
      note: rest.note,
    });
  };

  for (const room of rooms) {
    const scene = TODAY_BY_ROOM[room.id];
    const castGuest = (role: Role) => addGuest(role.name, role.country, role.dial, role.note);
    const first = scene.leaving ?? scene.gone ?? scene.staying;
    const sceneStart = first ? today - first.since : (room.closed?.from ?? today);

    // The two weeks before today.
    let cursor = today - PAST_DAYS - 3 - Math.floor(random() * 4);
    while (cursor < sceneStart) {
      if (random() < 0.4) {
        cursor += 1 + Math.floor(random() * 2);
        continue;
      }
      const end = Math.min(cursor + pick(STAY_LENGTHS), sceneStart);
      addStay(room, someGuest(cursor, end), cursor, end, "left");
      cursor = end;
    }

    // Today.
    if (scene.leaving) {
      const { since, due, stayNote, adults, children, source } = scene.leaving;
      addStay(room, castGuest(scene.leaving), today - since, today, "in", { due, adults, children: children ?? 0, source, note: stayNote });
    }
    if (scene.gone) {
      const { since, adults } = scene.gone;
      addStay(room, castGuest(scene.gone), today - since, today, "left", { adults, children: 0 });
    }
    if (scene.staying) {
      const { since, left, due, stayNote, adults, children, source } = scene.staying;
      addStay(room, castGuest(scene.staying), today - since, today + left, "in", { due, adults, children: children ?? 0, source, note: stayNote });
    }
    if (scene.arriving) {
      const { nights, at, stayNote, adults, children, source } = scene.arriving;
      addStay(room, castGuest(scene.arriving), today, today + nights, "booked", { adults: adults ?? 2, children: children ?? 0, source: source ?? "Website", arrives: at, note: stayNote });
    }

    // The weeks ahead, which thin out the further they are.
    cursor = today + scene.nextIn;
    const horizon = today + FUTURE_DAYS + 2;
    while (cursor < horizon) {
      const lead = cursor - today;
      const end = cursor + pick(STAY_LENGTHS);
      const status = lead > 3 && random() < 0.1 ? "hold" : "booked";
      const hour = 13 + Math.floor(random() * 7);
      addStay(room, someGuest(cursor, end), cursor, end, status, {
        arrives: `${hour}:${pick(["00", "15", "30", "45"])}`,
      });
      cursor = end;
      if (random() < 0.46 + lead * 0.012) {
        cursor += 1 + Math.floor(random() * (2 + lead / 9));
      }
    }
  }

  return { rooms, guests, stays, notes: buildNotes() };
}

function buildNotes(): HandoverNote[] {
  return [
    { id: "n1", text: "Taxi for Ingrid Solberg, room 305, at 06:30 tomorrow.", done: false },
    { id: "n2", text: "Plumber comes back to 208 in the morning. Key is with maintenance.", done: false },
    { id: "n3", text: "Lift inspection paper is signed and in the drawer.", done: true },
  ];
}

/** Room takings for nights before the bookings we still keep in full. */
export function archivedTakings(day: Day) {
  const random = randomFrom(day * 7919);
  const base = isWeekend(day) ? 3340 : 2830;
  return Math.round(base + (random() - 0.5) * 720);
}
