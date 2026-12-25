import { ROOM_KINDS } from "@/lib/hotel";
import type { Day, Room } from "@/lib/types";

export const BAR_HEIGHT = 30;
export const GROUP_HEIGHT = 34;

export type GroupBy = "floor" | "kind";

const FLOOR_TITLES: Record<number, string> = {
  4: "Top floor",
  3: "Third floor",
  2: "Second floor",
  1: "First floor",
};

export interface RoomRow {
  room: Room;
  /** Distance from the top of the first row. */
  y: number;
}

export interface GroupRow {
  title: string;
  y: number;
}

export interface TimelineLayout {
  groups: GroupRow[];
  rows: RoomRow[];
  height: number;
  yOf: Map<string, number>;
}

export function layOut(rooms: Room[], by: GroupBy, rowHeight: number): TimelineLayout {
  const sections =
    by === "floor"
      ? [4, 3, 2, 1].map((floor) => ({ title: FLOOR_TITLES[floor], rooms: rooms.filter((r) => r.floor === floor) }))
      : [...ROOM_KINDS].reverse().map((kind) => ({ title: kind, rooms: rooms.filter((r) => r.kind === kind) }));

  const groups: GroupRow[] = [];
  const rows: RoomRow[] = [];
  let y = 0;
  for (const section of sections) {
    if (section.rooms.length === 0) continue;
    groups.push({ title: section.title, y });
    y += GROUP_HEIGHT;
    for (const room of section.rooms) {
      rows.push({ room, y });
      y += rowHeight;
    }
  }
  return { groups, rows, height: y, yOf: new Map(rows.map((r) => [r.room.id, r.y])) };
}

/** The room whose row is closest to a height, so a drop never lands between rows. */
export function roomAt(layout: TimelineLayout, y: number, rowHeight: number) {
  let best = layout.rows[0];
  let distance = Infinity;
  for (const row of layout.rows) {
    const d = Math.abs(row.y + rowHeight / 2 - y);
    if (d < distance) {
      best = row;
      distance = d;
    }
  }
  return best.room.id;
}

export interface Placement {
  roomId: string;
  start: Day;
  end: Day;
}
