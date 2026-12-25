"use client";

import { useRef, useState } from "react";
import { longDate, monthGrid, monthName, partsOf } from "@/lib/dates";
import { cx } from "@/lib/format";
import type { Day } from "@/lib/types";
import { IconButton } from "./controls";
import { BackIcon, ForwardIcon } from "./icons";

const WEEKDAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

/** Pick an arrival day, then a departure day. */
export function MonthPicker({
  start,
  end,
  min,
  onChange,
}: {
  start: Day;
  end: Day | null;
  min: Day;
  onChange: (start: Day, end: Day | null) => void;
}) {
  const grid = useRef<HTMLDivElement>(null);
  const shown = partsOf(start);
  const [view, setView] = useState({ year: shown.year, month: shown.month });
  const [focus, setFocus] = useState<Day>(start);
  const [hover, setHover] = useState<Day | null>(null);

  const days = monthGrid(view.year, view.month);
  const inMonth = (day: Day) => partsOf(day).month === view.month;
  const weeks = Array.from({ length: 6 }, (_, i) => days.slice(i * 7, i * 7 + 7)).filter((week) => week.some(inMonth));
  const middle = days[15];
  const minView = partsOf(min);
  const atStart = view.year === minView.year && view.month === minView.month;

  const turn = (by: number) => {
    const next = new Date(Date.UTC(view.year, view.month + by, 1));
    setView({ year: next.getUTCFullYear(), month: next.getUTCMonth() });
  };

  const pick = (day: Day) => {
    if (end === null && day > start) onChange(start, day);
    else onChange(day, null);
  };

  const moveFocus = (to: Day) => {
    const day = Math.max(min, to);
    const p = partsOf(day);
    setFocus(day);
    setView({ year: p.year, month: p.month });
    requestAnimationFrame(() => grid.current?.querySelector<HTMLElement>(`[data-day="${day}"]`)?.focus());
  };

  const previewEnd = end ?? (hover !== null && hover > start ? hover : null);
  const tabStop = days.includes(focus) && inMonth(focus) ? focus : (days.find((d) => inMonth(d) && d >= min) ?? days[0]);

  return (
    <div className="rounded-md border border-line bg-raise p-2">
      <div className="flex items-center justify-between">
        <IconButton label="Previous month" disabled={atStart} className="disabled:opacity-25" onClick={() => turn(-1)}>
          <BackIcon className="size-[18px]" />
        </IconButton>
        <p className="font-semibold" aria-live="polite">
          {monthName(middle)} {view.year}
        </p>
        <IconButton label="Next month" onClick={() => turn(1)}>
          <ForwardIcon className="size-[18px]" />
        </IconButton>
      </div>

      <div
        ref={grid}
        role="grid"
        aria-label={`${monthName(middle)} ${view.year}`}
        onPointerLeave={() => setHover(null)}
        onKeyDown={(event) => {
          const step = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -7, ArrowDown: 7 }[event.key];
          if (!step) return;
          event.preventDefault();
          moveFocus(focus + step);
        }}
      >
        <div role="row" className="grid grid-cols-7 pb-1 text-center text-note text-mute">
          {WEEKDAYS.map((name) => (
            <span key={name} role="columnheader">
              {name}
            </span>
          ))}
        </div>
        {weeks.map((week) => (
          <div key={week[0]} role="row" className="relative grid grid-cols-7">
            <Range week={week} start={start} end={previewEnd} soft={end === null} month={view.month} />
            {week.map((day) => {
              if (!inMonth(day)) return <span key={day} role="gridcell" />;
              const chosen = day === start || day === end;
              return (
                <span key={day} role="gridcell" aria-selected={chosen} className="relative">
                  <button
                    type="button"
                    data-day={day}
                    disabled={day < min}
                    tabIndex={day === tabStop ? 0 : -1}
                    aria-label={`${longDate(day)}${day === start ? ", arrival" : day === end ? ", departure" : ""}`}
                    onClick={() => {
                      setFocus(day);
                      pick(day);
                    }}
                    onFocus={() => setFocus(day)}
                    onPointerEnter={() => setHover(day)}
                    className={cx(
                      "h-10 w-full rounded text-center tabular-nums disabled:pointer-events-none disabled:text-mute disabled:opacity-45",
                      chosen ? "font-bold text-[#2b1a00]" : previewEnd !== null && day > start && day < previewEnd ? "text-[#2b1a00]" : "hover:bg-hover",
                    )}
                  >
                    {partsOf(day).date}
                  </button>
                </span>
              );
            })}
          </div>
        ))}
      </div>
    </div>
  );
}

const TIP = 11;

/** The part of the stay that falls in one week, with a point at each true end. */
function Range({ week, start, end, soft, month }: { week: Day[]; start: Day; end: Day | null; soft: boolean; month: number }) {
  const visible = week.filter((day) => partsOf(day).month === month);
  const last = end ?? start;
  const from = Math.max(start, visible[0]);
  const to = Math.min(last, visible[visible.length - 1]);
  if (from > to) return null;

  const pointsLeft = from === start;
  const pointsRight = to === last;
  const left = pointsLeft ? `0 50%, ${TIP}px 0` : "0 0";
  const leftEnd = pointsLeft ? `${TIP}px 100%` : "0 100%";
  const right = pointsRight
    ? `calc(100% - ${TIP}px) 0, 100% 50%, calc(100% - ${TIP}px) 100%`
    : "100% 0, 100% 100%";
  const column = week.indexOf(from);
  const span = to - from + 1;

  return (
    <span
      aria-hidden="true"
      className="absolute inset-y-[3px]"
      style={{
        left: `calc(${(column / 7) * 100}% + 2px)`,
        width: `calc(${(span / 7) * 100}% - 4px)`,
        background: "#f0a81e",
        opacity: soft ? 0.72 : 1,
        clipPath: `polygon(${left}, ${right}, ${leftEnd})`,
      }}
    />
  );
}
