"use client";

import { useCallback, useRef, useState } from "react";
import { dateRange } from "@/lib/dates";
import { useMedia } from "@/lib/hooks";
import { useDesk } from "@/lib/store";
import type { Day, Tone } from "@/lib/types";
import { useUi } from "@/lib/ui";
import { Button, IconButton, Segmented } from "../controls";
import { BackIcon, ForwardIcon, PlusIcon } from "../icons";
import { ToneMark } from "../KeyTag";
import type { GroupBy } from "./layout";
import { Timeline, type TimelineHandle } from "./Timeline";

type Zoom = "week" | "fortnight" | "month";
const VISIBLE: Record<Zoom, number> = { week: 7, fortnight: 14, month: 30 };

const LEGEND: { tone: Tone; label: string }[] = [
  { tone: "arriving", label: "Arriving today" },
  { tone: "booked", label: "Booked" },
  { tone: "in", label: "In house" },
  { tone: "leaving", label: "Leaving today" },
  { tone: "left", label: "Left" },
  { tone: "hold", label: "On hold" },
];

export function CalendarPage() {
  const { ready, today } = useDesk();
  const openPanel = useUi((s) => s.openPanel);
  const wide = useMedia("(min-width: 768px)");
  const timeline = useRef<TimelineHandle>(null);

  const [zoom, setZoom] = useState<Zoom | null>(null);
  const [groupBy, setGroupBy] = useState<GroupBy>("floor");
  const [view, setView] = useState<[Day, Day] | null>(null);
  const onView = useCallback((first: Day, last: Day) => setView([first, last]), []);

  const chosen: Zoom = zoom ?? (wide ? "fortnight" : "week");
  const shownZoom: Zoom = !wide && chosen === "month" ? "fortnight" : chosen;
  const opening = shownZoom === "week" ? 1 : 2;

  return (
    <div className="group flex h-[calc(100dvh-56px-64px-env(safe-area-inset-bottom))] flex-col md:h-[calc(100dvh-65px)]">
      <div className="flex flex-wrap items-center gap-x-4 gap-y-3 px-4 py-4 md:px-8 md:py-5">
        <h1 className="display mr-auto min-h-[1em] text-[1.75rem] leading-none lg:text-[2.25rem]">
          {view ? dateRange(view[0], view[1]) : ready ? "" : "Calendar"}
        </h1>

        <div className="flex items-center rounded-md border border-line bg-raise">
          <IconButton label="Earlier" className="rounded-r-none" onClick={() => timeline.current?.turn(-1)}>
            <BackIcon className="size-[18px]" />
          </IconButton>
          <button
            type="button"
            className="h-11 px-3 text-note font-semibold hover:bg-hover md:h-10"
            onClick={() => timeline.current?.goTo(today - opening)}
          >
            Today
          </button>
          <IconButton label="Later" className="rounded-l-none" onClick={() => timeline.current?.turn(1)}>
            <ForwardIcon className="size-[18px]" />
          </IconButton>
        </div>

        <Segmented<Zoom>
          label="Days on screen"
          value={shownZoom}
          options={[
            { value: "week", label: "Week" },
            { value: "fortnight", label: "2 weeks" },
            ...(wide ? [{ value: "month" as const, label: "Month" }] : []),
          ]}
          onChange={setZoom}
        />
        <Segmented<GroupBy>
          label="Group rooms"
          value={groupBy}
          className="max-lg:hidden"
          options={[
            { value: "floor", label: "By floor" },
            { value: "kind", label: "By type" },
          ]}
          onChange={setGroupBy}
        />
        <Button
          look="primary"
          className="max-lg:w-10 max-lg:px-0 max-md:hidden"
          aria-label="New booking"
          onClick={() => openPanel({ type: "new-stay" })}
        >
          <PlusIcon className="size-[18px]" />
          <span className="max-lg:hidden">New booking</span>
        </Button>
      </div>

      {ready ? (
        <Timeline ref={timeline} visibleDays={VISIBLE[shownZoom]} groupBy={groupBy} onView={onView} />
      ) : (
        <div className="flex-1 border-y border-line" />
      )}

      <div className="no-scrollbar flex shrink-0 items-center gap-x-5 overflow-x-auto px-4 py-2.5 text-note whitespace-nowrap text-mute md:px-8">
        {LEGEND.map((item) => (
          <span key={item.tone} className="flex items-center gap-2">
            <ToneMark tone={item.tone} />
            {item.label}
          </span>
        ))}
        <span className="ml-auto hidden pl-6 xl:block">
          <span className="group-has-[.bar:focus-visible]:hidden">
            Drag a booking to move it, pull an end to change the nights, or drag across empty days to book.
          </span>
          <span className="hidden group-has-[.bar:focus-visible]:inline group-has-[.bar[data-held]]:hidden!">
            Space picks this booking up. The arrow keys go to the next one, and Enter opens it.
          </span>
          <span className="hidden group-has-[.bar[data-held]:focus-visible]:inline">
            Arrow keys move it, Shift with an arrow changes the nights, Enter drops it, and Esc puts it back.
          </span>
        </span>
        <span className="pl-2 md:hidden">Hold a booking to move it. Tap an empty day to book.</span>
      </div>
    </div>
  );
}
