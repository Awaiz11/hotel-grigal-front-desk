"use client";

import { AnimatePresence, motion } from "motion/react";
import { useMemo, useState } from "react";
import { countWord, cx, plural } from "@/lib/format";
import { arrivalFor, guestInRoom, roomState, STATE_LABEL } from "@/lib/hotel";
import { relativeDay } from "@/lib/dates";
import { useDesk } from "@/lib/store";
import type { Floor, Room } from "@/lib/types";
import { useUi } from "@/lib/ui";
import { Button, Segmented } from "../controls";
import { PlusIcon } from "../icons";
import { ToneMark } from "../KeyTag";
import { CleaningRound } from "./CleaningRound";
import { FloorPlan, spotFor } from "./FloorPlan";
import { RoomTable } from "./RoomTable";

type View = "plan" | "list";

const FLOOR_NAME: Record<Floor, string> = {
  4: "Top floor",
  3: "Third floor",
  2: "Second floor",
  1: "First floor",
};

export function RoomsPage() {
  const { rooms, ready } = useDesk();
  const openPanel = useUi((s) => s.openPanel);
  const [view, setView] = useState<View>("plan");

  const toClean = rooms.filter((r) => !r.clean).length;

  return (
    <div className="mx-auto flex w-full max-w-[1560px] flex-1 flex-col px-4 pt-6 pb-14 md:px-8 md:pt-8">
      <div className="mb-7 flex flex-wrap items-end justify-between gap-x-8 gap-y-5">
        <h1 className="display text-[clamp(2.25rem,4.6vw,3.25rem)] leading-none">
          {!ready
            ? "Rooms"
            : toClean === 0
              ? "Every room is clean."
              : `${countWord(toClean, true)} ${plural(toClean, "room needs", "rooms need")} cleaning.`}
        </h1>
        <div className="flex w-full flex-wrap items-center justify-between gap-3 sm:w-auto">
          <Segmented<View>
            label="View"
            value={view}
            options={[
              { value: "plan", label: "Floor plan" },
              { value: "list", label: "List" },
            ]}
            onChange={setView}
          />
          <Button onClick={() => openPanel({ type: "room-form" })}>
            <PlusIcon className="size-[18px]" />
            Add a room
          </Button>
        </div>
      </div>
      {ready && (view === "plan" ? <Building /> : <RoomTable />)}
    </div>
  );
}

/* ------------------------------------------------------ plan and its lift */

function Building() {
  const { rooms, stays, today } = useDesk();
  const [floor, setFloor] = useState<Floor>(() => {
    // Start on the lowest floor with something to do.
    const busy = rooms.find((r) => roomState(r, stays, today) === "dirty");
    return busy?.floor ?? 1;
  });
  const [up, setUp] = useState(true);
  const [near, setNear] = useState<string | null>(null);

  const go = (next: Floor) => {
    if (next === floor) return;
    setUp(next > floor);
    setFloor(next);
  };
  const onFloor = rooms.filter((r) => r.floor === floor);
  const undrawn = onFloor.filter((r) => !spotFor(r));

  return (
    <div className="grid gap-x-12 gap-y-8 xl:grid-cols-[minmax(0,1fr)_400px]">
      <div className="min-w-0">
        <div className="flex flex-col gap-5 md:flex-row md:items-start">
          <Lift floor={floor} onGo={go} />
          <div className="min-w-0 flex-1">
            <div className="flex items-baseline justify-between gap-4">
              <h2 className="display text-head">{FLOOR_NAME[floor]}</h2>
              <p className="text-note text-mute">The sea is at the top</p>
            </div>
            <div className="relative -mx-4 mt-3 overflow-x-auto overflow-y-hidden px-4 md:mx-0 md:px-0">
              <AnimatePresence mode="popLayout" initial={false} custom={up}>
                <motion.div
                  key={floor}
                  custom={up}
                  variants={{
                    enter: (goingUp: boolean) => ({ y: goingUp ? "-70%" : "70%", opacity: 0 }),
                    here: { y: 0, opacity: 1 },
                    leave: (goingUp: boolean) => ({ y: goingUp ? "70%" : "-70%", opacity: 0 }),
                  }}
                  initial="enter"
                  animate="here"
                  exit="leave"
                  transition={{ type: "spring", stiffness: 210, damping: 28 }}
                >
                  <FloorPlan floor={floor} near={near} onNear={setNear} />
                </motion.div>
              </AnimatePresence>
            </div>
            {undrawn.length > 0 && (
              <p className="mt-3 text-note text-mute">
                {undrawn.map((r) => r.id).join(", ")} {plural(undrawn.length, "is", "are")} in the list but not on the drawing yet.
              </p>
            )}
          </div>
        </div>
        <div className="mt-12 hidden xl:block">
          <CleaningRound />
        </div>
      </div>

      <ul className="border-t border-line xl:mt-10" onPointerLeave={() => setNear(null)}>
        {onFloor.map((room) => (
          <FloorRow key={room.id} room={room} near={near === room.id} onNear={setNear} />
        ))}
      </ul>
      <div className="mt-4 xl:hidden">
        <CleaningRound />
      </div>
    </div>
  );
}

/** Pick a floor the way you would in the building. */
function Lift({ floor, onGo }: { floor: Floor; onGo: (floor: Floor) => void }) {
  const { rooms } = useDesk();
  return (
    <div
      role="radiogroup"
      aria-label="Floor"
      className="flex w-fit gap-2 rounded-lg border border-line bg-sheet p-2 md:flex-col"
      onKeyDown={(event) => {
        const step = { ArrowUp: 1, ArrowRight: 1, ArrowDown: -1, ArrowLeft: -1 }[event.key];
        if (!step) return;
        event.preventDefault();
        const next = Math.max(1, Math.min(4, floor + step)) as Floor;
        onGo(next);
        event.currentTarget.querySelector<HTMLElement>(`[data-floor="${next}"]`)?.focus();
      }}
    >
      {([4, 3, 2, 1] as Floor[]).map((n) => {
        const on = n === floor;
        const toClean = rooms.filter((r) => r.floor === n && !r.clean).length;
        return (
          <button
            key={n}
            type="button"
            role="radio"
            data-floor={n}
            aria-checked={on}
            tabIndex={on ? 0 : -1}
            aria-label={`${FLOOR_NAME[n]}${toClean ? `, ${toClean} to clean` : ""}`}
            onClick={() => onGo(n)}
            className={cx(
              "door relative grid size-12 place-items-center rounded-full border-2 text-[1.375rem] leading-none transition-[background-color,border-color,box-shadow] duration-200",
              on
                ? "border-[#f0a81e] bg-[#f0a81e] text-[#2b1a00] shadow-[0_0_0_4px_rgb(240_168_30/0.28)]"
                : "border-line bg-raise hover:border-mute",
            )}
          >
            {n}
            {toClean > 0 && (
              <span className="absolute -top-1 -right-1 grid size-5 place-items-center rounded-full bg-[#a6d2e8] font-sans text-[0.75rem] font-bold text-[#0f2b38] ring-2 ring-[var(--sheet)] [font-stretch:100%]">
                {toClean}
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
}

function FloorRow({ room, near, onNear }: { room: Room; near: boolean; onNear: (id: string | null) => void }) {
  const { stays, guests, today, markClean } = useDesk();
  const openPanel = useUi((s) => s.openPanel);
  const state = roomState(room, stays, today);
  const inside = guestInRoom(stays, room.id);
  const arriving = arrivalFor(stays, room.id, today);
  const nameOf = (id?: string) => guests.find((g) => g.id === id)?.name ?? "";

  const line = useMemo(() => {
    if (state === "in") return `${nameOf(inside?.guestId)}, until ${relativeDay(inside!.end, today)}`;
    if (state === "leaving") return `${nameOf(inside?.guestId)} leaves today`;
    if (state === "arriving") return `${nameOf(arriving?.guestId)} at ${arriving?.arrives}`;
    if (state === "closed") return room.closed!.reason;
    return `${room.kind}, ${room.beds.toLowerCase()}`;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state, inside, arriving, guests, room, today]);

  return (
    <li
      onPointerEnter={() => onNear(room.id)}
      className={cx("flex items-center gap-3 border-b border-line-soft transition-colors", near && "bg-hover")}
    >
      <button
        type="button"
        onClick={() => openPanel({ type: "room", id: room.id })}
        className="flex min-h-[60px] min-w-0 flex-1 items-center gap-4 px-2 py-2 text-left focus-visible:-outline-offset-2"
      >
        <span className="door w-10 text-[1.5rem] leading-none">{room.id}</span>
        <span className="min-w-0">
          <span className="flex items-center gap-2 font-semibold">
            <ToneMark tone={state} />
            {STATE_LABEL[state]}
          </span>
          <span className="mt-0.5 block truncate text-note text-mute">{line}</span>
        </span>
      </button>
      {state === "dirty" && (
        <Button size="sm" className="mr-2" onClick={() => markClean(room.id)}>
          Mark clean
        </Button>
      )}
    </li>
  );
}
