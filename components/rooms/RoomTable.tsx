"use client";

import { useMemo, useState } from "react";
import { relativeDay } from "@/lib/dates";
import { euro, searchable } from "@/lib/format";
import { arrivalFor, guestInRoom, isActive, ROOM_KINDS, ROOM_STATES, roomState, STATE_LABEL } from "@/lib/hotel";
import { useDesk } from "@/lib/store";
import type { Room, RoomKind, RoomState } from "@/lib/types";
import { useUi } from "@/lib/ui";
import { Button, Input, Select } from "../controls";
import { SearchIcon } from "../icons";
import { KeyTag, ToneMark } from "../KeyTag";
import { SortHead, useSort } from "../SortHead";

interface Line {
  room: Room;
  state: RoomState;
  who: string;
  next: string;
  nextDay: number;
}

type SortKey = "room" | "kind" | "rate" | "state" | "next";

export function RoomTable() {
  const { rooms, stays, guests, today, markClean } = useDesk();
  const openPanel = useUi((s) => s.openPanel);
  const [query, setQuery] = useState("");
  const [kind, setKind] = useState<RoomKind | "all">("all");
  const [state, setState] = useState<RoomState | "all">("all");
  const { sort, toggle, compare } = useSort<SortKey>("room");

  const lines = useMemo(() => {
    const names = new Map(guests.map((g) => [g.id, g.name]));
    return rooms.map((room): Line => {
      const now = guestInRoom(stays, room.id) ?? arrivalFor(stays, room.id, today);
      const next = stays
        .filter((s) => s.roomId === room.id && isActive(s) && s.start > today && s.status !== "in")
        .sort((a, b) => a.start - b.start)[0];
      return {
        room,
        state: roomState(room, stays, today),
        who: names.get(now?.guestId ?? "") ?? "",
        next: next ? relativeDay(next.start, today) : "Nothing yet",
        nextDay: next?.start ?? Infinity,
      };
    });
  }, [rooms, stays, guests, today]);

  const shown = useMemo(() => {
    const words = searchable(query.trim()).split(/\s+/).filter(Boolean);
    const value = (line: Line) =>
      ({
        room: line.room.id,
        kind: ROOM_KINDS.indexOf(line.room.kind),
        rate: line.room.rate,
        state: ROOM_STATES.indexOf(line.state),
        next: line.nextDay,
      })[sort.key];
    return lines
      .filter(
        (line) =>
          (kind === "all" || line.room.kind === kind) &&
          (state === "all" || line.state === state) &&
          words.every((w) => searchable(`${line.room.id} ${line.room.kind} ${line.room.beds} ${line.who}`).includes(w)),
      )
      .sort((a, b) => compare(value(a), value(b)) || a.room.id.localeCompare(b.room.id));
  }, [lines, query, kind, state, sort, compare]);

  const clear = () => {
    setQuery("");
    setKind("all");
    setState("all");
  };

  return (
    <div>
      <div className="mb-4 flex flex-wrap gap-3">
        <div className="relative w-full sm:w-72">
          <SearchIcon className="pointer-events-none absolute top-1/2 left-3 size-[18px] -translate-y-1/2 text-mute" />
          <Input
            type="search"
            aria-label="Find a room"
            placeholder="Number, type, beds or guest"
            className="pl-9"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
          />
        </div>
        <Select aria-label="Type" className="min-w-36 flex-1 sm:flex-none" value={kind} onChange={(e) => setKind(e.target.value as RoomKind | "all")}>
          <option value="all">Every type</option>
          {ROOM_KINDS.map((k) => (
            <option key={k}>{k}</option>
          ))}
        </Select>
        <Select aria-label="State" className="min-w-40 flex-1 sm:flex-none" value={state} onChange={(e) => setState(e.target.value as RoomState | "all")}>
          <option value="all">Every state</option>
          {ROOM_STATES.map((s) => (
            <option key={s} value={s}>
              {STATE_LABEL[s]}
            </option>
          ))}
        </Select>
      </div>

      {shown.length === 0 ? (
        <div className="border-t border-line py-12">
          <p className="text-name font-semibold">No room fits all of that.</p>
          <p className="mt-1 text-mute">Try another type or state, or start again.</p>
          <Button className="mt-4" onClick={clear}>
            Show every room
          </Button>
        </div>
      ) : (
        <table className="w-full text-left">
          <thead className="text-note text-mute">
            <tr className="border-b border-line">
              <SortHead id="room" sort={sort} onSort={toggle}>Room</SortHead>
              <SortHead id="kind" sort={sort} onSort={toggle} className="hidden sm:table-cell">Type</SortHead>
              <th scope="col" className="hidden py-2 font-semibold lg:table-cell">Beds</th>
              <SortHead id="state" sort={sort} onSort={toggle}>Today</SortHead>
              <SortHead id="next" sort={sort} onSort={toggle} className="hidden md:table-cell">Next booking</SortHead>
              <SortHead id="rate" sort={sort} onSort={toggle} right>Rate</SortHead>
              <th scope="col" className="hidden w-32 md:table-cell">
                <span className="sr-only">Actions</span>
              </th>
            </tr>
          </thead>
          <tbody>
            {shown.map(({ room, state: roomNow, who, next }) => (
              <tr
                key={room.id}
                className="cursor-pointer border-b border-line-soft transition-colors hover:bg-hover"
                onClick={() => openPanel({ type: "room", id: room.id })}
              >
                <th scope="row" className="w-16 py-2 pr-3 md:w-20">
                  <button
                    type="button"
                    className="block rounded"
                    aria-label={`Open room ${room.id}`}
                    onClick={(event) => {
                      event.stopPropagation();
                      openPanel({ type: "room", id: room.id });
                    }}
                  >
                    <KeyTag number={room.id} tone={roomNow} size={30} />
                  </button>
                </th>
                <td className="hidden py-2 pr-4 sm:table-cell">
                  <span className="font-semibold">{room.kind}</span>
                  <span className="block text-note text-mute">{room.side} side</span>
                </td>
                <td className="hidden py-2 pr-4 lg:table-cell">
                  {room.beds}
                  <span className="block text-note text-mute">Sleeps {room.sleeps}</span>
                </td>
                <td className="py-2 pr-4">
                  <span className="flex items-center gap-2 font-semibold">
                    <ToneMark tone={roomNow} className="hidden sm:block" />
                    {STATE_LABEL[roomNow]}
                  </span>
                  <span className="block text-note text-mute">
                    {roomNow === "closed" ? room.closed!.reason : who || <span className="sm:hidden">{room.kind}</span>}
                  </span>
                </td>
                <td className="hidden py-2 pr-4 md:table-cell">{next.charAt(0).toUpperCase() + next.slice(1)}</td>
                <td className="py-2 text-right tabular-nums">{euro(room.rate)}</td>
                <td className="hidden py-2 pl-4 text-right md:table-cell">
                  {!room.clean && (
                    <Button
                      size="sm"
                      onClick={(event) => {
                        event.stopPropagation();
                        markClean(room.id);
                      }}
                    >
                      Mark clean
                    </Button>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </div>
  );
}
