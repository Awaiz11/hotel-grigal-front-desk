"use client";

import { useMemo } from "react";
import { cx, euro, plural } from "@/lib/format";
import { findClash, ROOM_KINDS } from "@/lib/hotel";
import { useDesk } from "@/lib/store";
import type { Day } from "@/lib/types";
import { KeyTag } from "../KeyTag";

/** Pick a room by picking its key. Only rooms free for the whole stay are shown. */
export function RoomPicker({
  start,
  end,
  people,
  value,
  ignoreStay,
  onPick,
}: {
  start: Day;
  end: Day;
  people: number;
  value?: string;
  ignoreStay?: string;
  onPick: (roomId: string) => void;
}) {
  const { rooms, stays } = useDesk();

  const groups = useMemo(() => {
    const open = rooms.filter(
      (room) =>
        room.id === value ||
        (room.sleeps >= people && !findClash(rooms, stays, { roomId: room.id, start, end }, ignoreStay)),
    );
    return ROOM_KINDS.map((kind) => ({ kind, rooms: open.filter((r) => r.kind === kind) })).filter(
      (group) => group.rooms.length > 0,
    );
  }, [rooms, stays, start, end, people, value, ignoreStay]);

  if (groups.length === 0) {
    return (
      <p className="rounded-md border border-line bg-raise px-4 py-3">
        No free room sleeps {people} {plural(people, "person", "people")} on these dates. Try other dates, or book two rooms.
      </p>
    );
  }

  return (
    <div role="radiogroup" aria-label="Free rooms" className="space-y-3">
      {groups.map((group) => (
        <div key={group.kind} className="grid grid-cols-[84px_1fr] items-center gap-3">
          <div className="leading-tight">
            <p className="font-semibold">{group.kind}</p>
            <p className="mt-0.5 text-note text-mute">from {euro(Math.min(...group.rooms.map((r) => r.rate)))}</p>
          </div>
          <div className="flex flex-wrap gap-1.5">
            {group.rooms.map((room) => {
              const on = room.id === value;
              return (
                <button
                  key={room.id}
                  type="button"
                  role="radio"
                  aria-checked={on}
                  aria-label={`Room ${room.id}, ${euro(room.rate)} a night, sleeps ${room.sleeps}`}
                  title={`${room.id}, ${euro(room.rate)} a night`}
                  onClick={() => onPick(room.id)}
                  className={cx(
                    "rounded-md p-1 transition-transform duration-150 hover:-translate-y-0.5",
                    on && "bg-hover",
                  )}
                >
                  <KeyTag number={room.id} tone={on ? "arriving" : "free"} size={36} />
                </button>
              );
            })}
          </div>
        </div>
      ))}
    </div>
  );
}
