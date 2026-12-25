import { describe, expect, it } from "vitest";
import { dateRange, dayOf, monthGrid, partsOf, tightRange } from "@/lib/dates";
import { countWord, euro, searchable, surname } from "@/lib/format";
import { bill, coversNight, findClash, freeRooms, isActive, roomState, soldRooms } from "@/lib/hotel";
import { buildHotel } from "@/lib/seed";
import type { Room, Stay } from "@/lib/types";

const TODAY = dayOf(2026, 11, 26);

const room = (patch: Partial<Room> = {}): Room => ({
  id: "204",
  floor: 2,
  kind: "Sea view",
  beds: "Two singles",
  sleeps: 2,
  side: "Sea",
  rate: 142,
  clean: true,
  ...patch,
});

const stay = (patch: Partial<Stay> = {}): Stay => ({
  id: "s001",
  guestId: "g001",
  roomId: "204",
  start: TODAY,
  end: TODAY + 3,
  status: "booked",
  adults: 2,
  children: 0,
  source: "Phone",
  rate: 142,
  extras: [],
  paid: 0,
  ...patch,
});

describe("finding a clash", () => {
  const rooms = [room()];

  it("lets one guest arrive on the day another leaves", () => {
    const stays = [stay()];
    expect(findClash(rooms, stays, { roomId: "204", start: TODAY + 3, end: TODAY + 5 })).toBeNull();
    expect(findClash(rooms, stays, { roomId: "204", start: TODAY - 2, end: TODAY })).toBeNull();
  });

  it("names the booking in the way when nights overlap", () => {
    const clash = findClash(rooms, [stay()], { roomId: "204", start: TODAY + 2, end: TODAY + 4 });
    expect(clash?.stay?.id).toBe("s001");
  });

  it("ignores the booking being moved, and cancelled ones", () => {
    const target = { roomId: "204", start: TODAY + 1, end: TODAY + 4 };
    expect(findClash(rooms, [stay()], target, "s001")).toBeNull();
    expect(findClash(rooms, [stay({ status: "cancelled" })], target)).toBeNull();
  });

  it("keeps bookings out of a closed room until it opens", () => {
    const closed = [room({ closed: { reason: "Paint", from: TODAY, until: TODAY + 2 } })];
    expect(findClash(closed, [], { roomId: "204", start: TODAY + 1, end: TODAY + 3 })?.by).toBe("closed");
    expect(findClash(closed, [], { roomId: "204", start: TODAY + 2, end: TODAY + 3 })).toBeNull();
  });
});

describe("the state of a room today", () => {
  it("follows the key", () => {
    expect(roomState(room(), [], TODAY)).toBe("free");
    expect(roomState(room(), [stay()], TODAY)).toBe("arriving");
    expect(roomState(room(), [stay({ status: "in" })], TODAY)).toBe("in");
    expect(roomState(room(), [stay({ status: "in", start: TODAY - 2, end: TODAY })], TODAY)).toBe("leaving");
  });

  it("asks for cleaning before the next arrival", () => {
    expect(roomState(room({ clean: false }), [stay()], TODAY)).toBe("dirty");
  });
});

describe("the bill", () => {
  it("adds nights and extras, and takes off what is paid", () => {
    const { total, due } = bill(stay({ extras: [{ label: "Bar", amount: 18 }], paid: 142 }));
    expect(total).toBe(142 * 3 + 18);
    expect(due).toBe(142 * 2 + 18);
  });

  it("is never below zero", () => {
    expect(bill(stay({ paid: 9999 })).due).toBe(0);
  });
});

describe("the demo hotel", () => {
  // A year of possible opening days, so no weekday or month end breaks it.
  const days = Array.from({ length: 366 }, (_, i) => TODAY + i);

  it("never puts two bookings in one room on the same night", () => {
    for (const today of days.filter((_, i) => i % 7 === 0)) {
      const { rooms, stays } = buildHotel(today);
      for (const { id } of rooms) {
        const inRoom = stays.filter((s) => s.roomId === id && isActive(s)).sort((a, b) => a.start - b.start);
        inRoom.slice(1).forEach((next, i) => expect(next.start).toBeGreaterThanOrEqual(inRoom[i].end));
      }
    }
  });

  it("opens on the same working day whatever the date", () => {
    for (const today of days) {
      const { rooms, stays } = buildHotel(today);
      expect(rooms).toHaveLength(28);
      expect(freeRooms(rooms, stays, today)).toHaveLength(9);
      expect(soldRooms(stays, today)).toBe(18);
      expect(stays.filter((s) => s.start === today && s.status === "booked")).toHaveLength(7);
      expect(stays.filter((s) => s.end === today && s.status === "in")).toHaveLength(5);
    }
  });

  it("puts no more people in a room than it sleeps, and no guest in two rooms at once", () => {
    const { rooms, stays } = buildHotel(TODAY);
    const sleeps = new Map(rooms.map((r) => [r.id, r.sleeps]));
    for (const s of stays) {
      expect(s.adults + s.children).toBeLessThanOrEqual(sleeps.get(s.roomId)!);
      expect(s.end).toBeGreaterThan(s.start);
      for (const other of stays) {
        if (other.id === s.id || other.guestId !== s.guestId) continue;
        expect(coversNight(other, s.start)).toBe(false);
      }
    }
  });
});

describe("dates and words", () => {
  it("crosses months and years", () => {
    expect(dateRange(TODAY, TODAY + 3)).toBe("26 to 29 December");
    expect(dateRange(TODAY + 4, TODAY + 7)).toBe("30 December to 2 January");
    expect(tightRange(TODAY, TODAY + 3)).toBe("26–29 Dec");
    expect(partsOf(TODAY + 7)).toMatchObject({ year: 2027, month: 0, date: 2 });
  });

  it("starts each month grid on a Monday", () => {
    for (let month = 0; month < 12; month++) expect(partsOf(monthGrid(2027, month)[0]).weekday).toBe(1);
  });

  it("writes money, counts and names the way the desk does", () => {
    expect(euro(1240)).toBe("€1,240");
    expect(euro(86.5)).toBe("€86.50");
    expect(countWord(9, true)).toBe("Nine");
    expect(countWord(27)).toBe("27");
    expect(surname("Sanne de Wit")).toBe("de Wit");
  });

  it("finds names typed without accents", () => {
    expect(searchable("Ġorġ Farrugia")).toBe("gorg farrugia");
    expect(searchable("Łukasz Wójcik")).toBe("lukasz wojcik");
    expect(searchable("Freja Kjær")).toBe("freja kjaer");
  });
});
