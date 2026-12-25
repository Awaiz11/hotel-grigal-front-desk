"use client";

import { useMemo, useState } from "react";
import { cx } from "@/lib/format";
import { ROOM_STATES, roomState, STATE_LABEL } from "@/lib/hotel";
import { useDesk } from "@/lib/store";
import type { RoomState } from "@/lib/types";
import { useUi } from "@/lib/ui";
import { Button } from "../controls";
import { PlusIcon } from "../icons";
import { KeyBoard } from "../KeyBoard";
import { ToneMark } from "../KeyTag";
import { Fullness, Sources, Takings } from "./Charts";
import { DeskList } from "./DeskList";
import { Headline } from "./Headline";
import { Notes } from "./Notes";

export function TodayPage() {
  const { rooms, stays, guests, today, ready } = useDesk();
  const openPanel = useUi((s) => s.openPanel);
  const [only, setOnly] = useState<RoomState | null>(null);

  const tally = useMemo(() => {
    const counts = Object.fromEntries(ROOM_STATES.map((s) => [s, 0])) as Record<RoomState, number>;
    for (const room of rooms) counts[roomState(room, stays, today)]++;
    return counts;
  }, [rooms, stays, today]);

  return (
    <div className="mx-auto w-full max-w-[1560px] px-4 pt-6 pb-16 md:px-8 md:pt-8">
      <div className="mb-9 flex flex-wrap items-end justify-between gap-x-8 gap-y-5">
        <Headline />
        <Button look="primary" className="w-full sm:w-auto" onClick={() => openPanel({ type: "new-stay" })}>
          <PlusIcon className="size-[18px]" />
          New booking
        </Button>
      </div>

      <div className="grid grid-cols-1 gap-x-12 gap-y-14 xl:grid-cols-[minmax(0,1fr)_400px]">
        <div className="min-w-0">
          <KeyBoard rooms={rooms} stays={stays} guests={guests} today={today} ready={ready} only={only} />
          <div className="no-scrollbar -mx-4 mt-3 flex gap-1 overflow-x-auto px-4 md:mx-0 md:flex-wrap md:px-0" role="group" aria-label="Show on the board">
            {ROOM_STATES.map((state) => (
              <button
                key={state}
                type="button"
                aria-pressed={only === state}
                disabled={!ready || tally[state] === 0}
                onClick={() => setOnly(only === state ? null : state)}
                className={cx(
                  "flex h-11 shrink-0 items-center gap-2 rounded-md px-3 text-note font-semibold transition-colors disabled:opacity-45 md:h-9",
                  only === state ? "bg-primary text-on-primary" : "hover:bg-hover",
                )}
              >
                <ToneMark tone={state} />
                {STATE_LABEL[state]}
                <span className="tabular-nums">{ready ? tally[state] : ""}</span>
              </button>
            ))}
          </div>
        </div>

        <DeskList />
        <Fullness />
        <Notes />
        <Takings />
        <Sources />
      </div>
    </div>
  );
}
