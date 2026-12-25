"use client";

import {
  useCallback,
  useEffect,
  useImperativeHandle,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type KeyboardEvent,
  type Ref,
} from "react";
import { dateRange, isWeekend, longDate, partsOf, weekdayName } from "@/lib/dates";
import { count, cx, euro, party } from "@/lib/format";
import { bill, freeRooms, isActive, nightsOf, stayLabel, stayTone } from "@/lib/hotel";
import { useMedia, useWidth } from "@/lib/hooks";
import { FUTURE_DAYS, PAST_DAYS } from "@/lib/seed";
import { tagPath } from "@/lib/shape";
import { useDesk } from "@/lib/store";
import type { Day, Stay } from "@/lib/types";
import { useUi } from "@/lib/ui";
import { ToneMark } from "../KeyTag";
import { Bar, type BarProps } from "./Bar";
import { BAR_HEIGHT, GROUP_HEIGHT, layOut, type GroupBy, type Placement } from "./layout";
import { canMove, useStayDrag, type Drag } from "./useStayDrag";

export interface TimelineHandle {
  goTo: (day: Day) => void;
  turn: (direction: 1 | -1) => void;
}

const DAYS = PAST_DAYS + FUTURE_DAYS + 1;
const HEADER = 62;

export function Timeline({
  ref,
  visibleDays,
  groupBy,
  onView,
}: {
  ref: Ref<TimelineHandle>;
  visibleDays: number;
  groupBy: GroupBy;
  /** Tells the page which days are on screen. */
  onView: (first: Day, last: Day) => void;
}) {
  const { rooms, stays, guests, today } = useDesk();
  const openPanel = useUi((s) => s.openPanel);
  const toast = useUi((s) => s.toast);

  const wide = useMedia("(min-width: 768px)");
  const side = wide ? 156 : 62;
  const rowHeight = wide ? 42 : 44;
  const scroller = useRef<HTMLDivElement>(null);
  const [measure, width] = useWidth<HTMLDivElement>();
  const attach = useCallback(
    (element: HTMLDivElement | null) => {
      scroller.current = element;
      measure(element);
    },
    [measure],
  );

  const dayWidth = width ? Math.max(20, (width - side) / visibleDays) : 0;
  const first = today - PAST_DAYS;
  const last = today + FUTURE_DAYS;
  const days = useMemo(() => Array.from({ length: DAYS }, (_, i) => first + i), [first]);
  const layout = useMemo(() => layOut(rooms, groupBy, rowHeight), [rooms, groupBy, rowHeight]);
  const names = useMemo(() => new Map(guests.map((g) => [g.id, g.name])), [guests]);
  const free = useMemo(
    () => days.map((day) => (day < today ? null : freeRooms(rooms, stays, day).length)),
    [days, rooms, stays, today],
  );

  const stacked = dayWidth < 58;
  const xOf = (day: Day) => (day - first + 0.5) * dayWidth;

  const onScreen = useMemo(
    () => stays.filter((s) => isActive(s) && s.end > first && s.start <= last),
    [stays, first, last],
  );

  const { drag, draft, pickUp, steer, letGo } = useStayDrag(
    scroller,
    { layout, dayWidth, rowHeight, side, first, last, today, rooms, stays },
    {
      onOpen: (id) => openPanel({ type: "stay", id }),
      onDraw: (to: Placement) => {
        const taken = stays.find((s) => isActive(s) && s.roomId === to.roomId && s.start < to.end && s.end > to.start);
        if (taken) {
          toast(`Room ${to.roomId} is taken by ${names.get(taken.guestId)}, ${dateRange(taken.start, taken.end)}`, undefined, "problem");
          return;
        }
        openPanel({ type: "new-stay", ...to });
      },
    },
  );

  /* ------------------------------------------------------------ scroll */

  const anchor = useRef<number | null>(null);

  // Open two days before today, and keep the same first day when the zoom changes.
  useLayoutEffect(() => {
    if (!scroller.current || !dayWidth) return;
    const day = anchor.current ?? PAST_DAYS - (visibleDays > 7 ? 2 : 1);
    scroller.current.scrollLeft = day * dayWidth;
    anchor.current = day;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [dayWidth]);

  /** The day at the left edge, under the room column. */
  const [edge, setEdge] = useState<Day>(first);
  const report = useRef("");
  const readView = useCallback(() => {
    const box = scroller.current;
    if (!box || !dayWidth) return;
    anchor.current = box.scrollLeft / dayWidth;
    // Bars that start off screen shorten their names to the part still showing.
    box.style.setProperty("--from", `${Math.round(box.scrollLeft)}px`);
    setEdge(first + Math.floor(anchor.current));
    const from = first + Math.round(anchor.current);
    const to = Math.min(last, from + Math.round((box.clientWidth - side) / dayWidth) - 1);
    const key = `${from}-${to}`;
    if (key !== report.current) {
      report.current = key;
      onView(from, to);
    }
  }, [dayWidth, first, last, side, onView]);
  useEffect(readView, [readView]);

  useImperativeHandle(ref, () => {
    const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
    const behavior = still ? "auto" : "smooth";
    return {
      goTo: (day) => scroller.current?.scrollTo({ left: (day - first) * dayWidth, behavior }),
      turn: (direction) =>
        scroller.current?.scrollBy({ left: direction * Math.max(1, visibleDays - 1) * dayWidth, behavior }),
    };
  }, [dayWidth, first, visibleDays]);

  /* ------------------------------------------------------ hover card */

  const [card, setCard] = useState<{ id: string; box: DOMRect } | null>(null);
  const cardTimer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const hideCard = () => {
    clearTimeout(cardTimer.current);
    setCard(null);
  };
  useEffect(() => () => clearTimeout(cardTimer.current), []);

  /* -------------------------------------------------------- keyboard */

  const [focusId, setFocusId] = useState<string | null>(null);
  const tabStop = focusId && onScreen.some((s) => s.id === focusId) ? focusId : (onScreen.find((s) => s.status === "in")?.id ?? onScreen[0]?.id);

  const focusBar = (id: string) => {
    setFocusId(id);
    const bar = scroller.current?.querySelector<HTMLElement>(`[data-bar="${id}"]`);
    bar?.focus({ preventScroll: true });
    if (bar && scroller.current) reveal(scroller.current, bar, side);
  };

  const onKeyDown = (event: KeyboardEvent) => {
    const id = (event.target as HTMLElement).closest<HTMLElement>("[data-bar]")?.dataset.bar;
    const stay = stays.find((s) => s.id === id);
    if (!stay) return;

    if (drag?.byKey) {
      if (steer(event.key, event.shiftKey)) {
        event.preventDefault();
        event.stopPropagation();
        requestAnimationFrame(() => {
          const ghost = scroller.current?.querySelector<HTMLElement>("[data-ghost]");
          if (ghost && scroller.current) reveal(scroller.current, ghost, side);
        });
      }
      return;
    }
    if (event.key === "Enter" || (event.key === " " && !canMove(stay))) {
      event.preventDefault();
      openPanel({ type: "stay", id: stay.id });
      return;
    }
    if (event.key === " ") {
      event.preventDefault();
      hideCard();
      pickUp(stay);
      return;
    }

    const middle = (s: Stay) => (s.start + s.end) / 2;
    const inRoom = (roomId: string) =>
      onScreen.filter((s) => s.roomId === roomId).sort((a, b) => a.start - b.start);
    let next: Stay | undefined;
    if (event.key === "ArrowLeft" || event.key === "ArrowRight") {
      const row = inRoom(stay.roomId);
      next = row[row.findIndex((s) => s.id === stay.id) + (event.key === "ArrowLeft" ? -1 : 1)];
    } else if (event.key === "ArrowUp" || event.key === "ArrowDown") {
      const way = event.key === "ArrowUp" ? -1 : 1;
      for (let i = layout.rows.findIndex((r) => r.room.id === stay.roomId) + way; layout.rows[i] && !next; i += way) {
        next = inRoom(layout.rows[i].room.id).sort(
          (a, b) => Math.abs(middle(a) - middle(stay)) - Math.abs(middle(b) - middle(stay)),
        )[0];
      }
    } else {
      return;
    }
    event.preventDefault();
    if (next) focusBar(next.id);
  };

  /* ------------------------------------------------------------ paint */

  // A drag redraws the calendar many times a second. Everything that stays the
  // same meanwhile is kept, so only the held tag and its outline are new.
  const header = useMemo(
    () => (
      <div className="sticky top-0 z-30 flex border-b border-line bg-page" style={{ height: HEADER }}>
        <div
          className="sticky left-0 z-10 flex shrink-0 flex-col justify-end border-r border-line bg-page pb-1.5 pl-4 text-note text-mute md:pl-8"
          style={{ width: side }}
        >
          <span className="hidden md:block">Rooms free</span>
          <span className="md:hidden">Free</span>
        </div>
        {days.map((day, i) => (
          <DayHead key={day} day={day} width={dayWidth} free={free[i]} isToday={day === today} stacked={stacked} />
        ))}
      </div>
    ),
    [days, side, dayWidth, stacked, free, today],
  );

  const grid = useMemo(
    () => (
      <>
        <DayColumns days={days} side={side} dayWidth={dayWidth} today={today} />

        {layout.groups.map((group) => (
          <div
            key={group.title}
            className="absolute inset-x-0 border-b border-line bg-page"
            style={{ top: group.y, height: GROUP_HEIGHT }}
          >
            <h2 className="sticky left-0 flex h-full w-fit items-end pb-1.5 pl-4 font-semibold whitespace-nowrap md:pl-8">
              {group.title}
            </h2>
          </div>
        ))}

        {layout.rows.map(({ room, y }) => (
          <div
            key={room.id}
            data-row={room.id}
            className="absolute inset-x-0 border-b border-line-soft"
            style={{ top: y, height: rowHeight }}
          >
            <button
              type="button"
              className="sticky left-0 z-20 flex h-full items-center gap-2.5 border-r border-line bg-page pl-4 text-left focus-visible:-outline-offset-2 md:pl-8"
              style={{ width: side }}
              onPointerDown={(event) => event.stopPropagation()}
              onClick={() => openPanel({ type: "room", id: room.id })}
              aria-label={`${room.id} ${groupBy === "kind" ? euro(room.rate) : room.kind}, open the room`}
            >
              <span className="door text-[1.1875rem] leading-none">{room.id}</span>{" "}
              <span className="hidden truncate text-note text-mute md:block">
                {groupBy === "kind" ? euro(room.rate) : room.kind}
              </span>
            </button>
          </div>
        ))}
      </>
    ),
    [days, side, dayWidth, today, layout, rowHeight, groupBy, openPanel],
  );

  const bars = useMemo(
    () =>
      onScreen.map((stay): BarProps => {
        const name = names.get(stay.guestId) ?? "Guest";
        return {
          id: stay.id,
          label: name,
          spoken: `${name}, room ${stay.roomId}, ${dateRange(stay.start, stay.end)}, ${stayLabel(stay, today)}`,
          tone: stayTone(stay, today),
          x: (stay.start - first + 0.5) * dayWidth + 1,
          y: (layout.yOf.get(stay.roomId) ?? 0) + (rowHeight - BAR_HEIGHT) / 2,
          width: nightsOf(stay) * dayWidth - 2,
          grips: stay.status === "in" ? "end" : canMove(stay) ? "both" : "none",
          movable: canMove(stay),
          crossing: stay.start <= edge && stay.end >= edge,
          tabStop: stay.id === tabStop,
          order: Math.max(0, stay.start - first - 10),
        };
      }),
    [onScreen, names, today, first, edge, dayWidth, layout, rowHeight, tabStop],
  );
  const barElements = useMemo(() => bars.map((bar) => <Bar key={bar.id} {...bar} />), [bars]);

  const held = drag && stays.find((s) => s.id === drag.id);
  const ghost: (Placement & { bad: boolean; label: string }) | null = drag
    ? {
        ...drag.to,
        bad: !!drag.clash,
        label: drag.clash
          ? drag.clash.by === "closed"
            ? "Closed"
            : `Taken by ${names.get(drag.clash.stay!.guestId)}`
          : "",
      }
    : draft
      ? {
          ...draft,
          bad: !!draft.clash,
          label: draft.clash ? "Taken" : count(draft.end - draft.start, "night"),
        }
      : null;

  const spokenDrag = drag?.byKey
    ? `${names.get(held?.guestId ?? "")}, room ${drag.to.roomId}, ${dateRange(drag.to.start, drag.to.end)}${drag.clash ? ", taken" : ""}`
    : "";

  return (
    <>
      <div
        ref={attach}
        className="timeline relative min-h-0 flex-1 overflow-auto border-y border-line"
        style={{ ["--side" as string]: `${side}px` }}
        role="group"
        aria-label="Bookings by room and day"
        onScroll={() => {
          readView();
          hideCard();
        }}
        onKeyDown={onKeyDown}
        onFocus={(event) => {
          const id = (event.target as HTMLElement).dataset.bar;
          if (id) setFocusId(id);
        }}
        onBlur={letGo}
        onPointerOver={(event) => {
          if (event.pointerType !== "mouse" || event.buttons) return;
          const bar = (event.target as HTMLElement).closest<HTMLElement>("[data-bar]");
          clearTimeout(cardTimer.current);
          if (!bar) return setCard(null);
          if (card?.id === bar.dataset.bar) return;
          cardTimer.current = setTimeout(
            () => setCard({ id: bar.dataset.bar!, box: bar.getBoundingClientRect() }),
            card ? 60 : 380,
          );
        }}
        onPointerLeave={hideCard}
        onPointerDown={hideCard}
      >
        {dayWidth > 0 && (
          <div className="relative" style={{ width: side + DAYS * dayWidth }}>
            {header}

            {/* Rooms and bookings */}
            <div className="relative" style={{ height: layout.height }}>
              {grid}
              {ghost && (
                <div
                  className="pointer-events-none absolute inset-x-0 bg-hover"
                  style={{ top: layout.yOf.get(ghost.roomId), height: rowHeight }}
                />
              )}

              <div className="pointer-events-none absolute inset-y-0" style={{ left: side, width: DAYS * dayWidth }}>
                <NowLine first={first} today={today} dayWidth={dayWidth} />

                {rooms.map((room) =>
                  room.closed && layout.yOf.has(room.id) ? (
                    <ClosedBar
                      key={`closed-${room.id}`}
                      reason={room.closed.reason}
                      x={xOf(room.closed.from) + 1}
                      y={layout.yOf.get(room.id)! + (rowHeight - BAR_HEIGHT) / 2}
                      width={(room.closed.until - room.closed.from) * dayWidth - 2}
                      onOpen={() => openPanel({ type: "room", id: room.id })}
                    />
                  ) : null,
                )}

                {bars.map((bar, i) =>
                  bar.id === drag?.id ? <Bar key={bar.id} {...holdBar(bar, drag, dayWidth)} /> : barElements[i],
                )}

                {ghost && (
                  <Ghost
                    x={xOf(ghost.start) + 1}
                    y={(layout.yOf.get(ghost.roomId) ?? 0) + (rowHeight - BAR_HEIGHT) / 2}
                    width={(ghost.end - ghost.start) * dayWidth - 2}
                    bad={ghost.bad}
                    label={ghost.label}
                  />
                )}
              </div>
            </div>
          </div>
        )}
      </div>

      <p id="bar-help" className="sr-only">
        Press space to pick up this booking. Then use the arrow keys to change the day or room, shift with left or right
        to change the nights, enter to drop it, and escape to leave it where it was.
      </p>
      <p aria-live="assertive" className="sr-only">
        {spokenDrag}
      </p>
      {card && !drag && <HoverCard id={card.id} box={card.box} />}
    </>
  );
}

/** How a booking looks while it is moved, or while one of its ends is pulled. */
function holdBar(bar: BarProps, drag: Drag, dayWidth: number): BarProps {
  if (drag.mode === "move") return { ...bar, held: { dx: drag.dx, dy: drag.dy, tilt: drag.tilt } };
  const held = { dx: 0, dy: 0, tilt: 0 };
  if (drag.mode === "end") return { ...bar, held, width: Math.max(dayWidth - 2, bar.width + drag.dx) };
  const pull = Math.min(drag.dx, bar.width - dayWidth + 2);
  return { ...bar, held, x: bar.x + pull, width: bar.width - pull };
}

/** Scrolls just enough to show an element beside the fixed room column. */
function reveal(scroller: HTMLElement, element: HTMLElement, side: number) {
  const box = scroller.getBoundingClientRect();
  const item = element.getBoundingClientRect();
  if (item.left < box.left + side) scroller.scrollLeft -= box.left + side + 24 - item.left;
  else if (item.right > box.right) scroller.scrollLeft += Math.min(item.right - box.right + 24, item.left - box.left - side - 24);
  if (item.top < box.top + HEADER) scroller.scrollTop -= box.top + HEADER + 12 - item.top;
  else if (item.bottom > box.bottom) scroller.scrollTop += item.bottom - box.bottom + 12;
}

function DayHead({ day, width, free, isToday, stacked }: { day: Day; width: number; free: number | null; isToday: boolean; stacked: boolean }) {
  const p = partsOf(day);
  const narrow = width < 34;
  return (
    <div
      className={cx("flex shrink-0 flex-col items-center justify-end pb-1.5 leading-none", isWeekend(day) && !isToday && "bg-hover", isToday && "bg-raise")}
      style={{ width }}
      aria-label={`${longDate(day)}${free === null ? "" : `, ${count(free, "room")} free`}`}
    >
      <span className={cx("flex gap-1", stacked ? "flex-col items-center" : "items-baseline")}>
        <span className={cx("text-[0.75rem]", isToday ? "font-bold" : "text-mute")}>
          {weekdayName(day).slice(0, narrow ? 1 : 3)}
        </span>
        <span className={cx("door leading-none", narrow ? "text-[0.9375rem]" : stacked ? "text-[1.125rem]" : "text-[1.25rem]")}>{p.date}</span>
      </span>
      <span className={cx("h-3 text-[0.75rem] tabular-nums", stacked ? "mt-1" : "mt-1.5", free === 0 ? "font-bold text-alert" : "text-mute")}>
        {free === null ? "" : free === 0 && !narrow ? "Full" : free}
      </span>
    </div>
  );
}

function DayColumns({ days, side, dayWidth, today }: { days: Day[]; side: number; dayWidth: number; today: Day }) {
  return (
    <div className="pointer-events-none absolute inset-y-0" style={{ left: side, width: days.length * dayWidth }} aria-hidden="true">
      {days.map((day, i) =>
        day === today || isWeekend(day) ? (
          <span
            key={day}
            className={cx("absolute inset-y-0", day === today ? "bg-raise" : "bg-hover")}
            style={{ left: i * dayWidth, width: dayWidth }}
          />
        ) : null,
      )}
      <span
        className="absolute inset-0"
        style={{
          backgroundImage: "linear-gradient(to right, var(--line-soft) 1px, transparent 1px)",
          backgroundSize: `${dayWidth}px 100%`,
        }}
      />
    </div>
  );
}

/** The time right now, so staff can see which side of the midday changeover they are on. */
function NowLine({ first, today, dayWidth }: { first: Day; today: Day; dayWidth: number }) {
  const [share, setShare] = useState<number | null>(null);
  useEffect(() => {
    const read = () => {
      const now = new Date();
      setShare((now.getHours() * 60 + now.getMinutes()) / 1440);
    };
    read();
    const timer = setInterval(read, 60_000);
    return () => clearInterval(timer);
  }, []);
  if (share === null) return null;
  return (
    <span
      aria-hidden="true"
      className="pointer-events-none absolute inset-y-0 w-px bg-alert opacity-70"
      style={{ left: (today - first + share) * dayWidth }}
    />
  );
}

/** Nights a room cannot be sold, because something in it is being repaired. */
function ClosedBar({ reason, x, y, width, onOpen }: { reason: string; x: number; y: number; width: number; onOpen: () => void }) {
  return (
    <button
      type="button"
      className="bar tone-closed cursor-pointer"
      style={{ left: x, top: y, width }}
      onPointerDown={(event) => event.stopPropagation()}
      onClick={onOpen}
    >
      <svg className="plate" width={width} height={BAR_HEIGHT} aria-hidden="true">
        <path d={tagPath(width, BAR_HEIGHT, 11, 4)} />
      </svg>
      <span className="relative block truncate px-5 text-[0.8125rem] leading-[30px] font-semibold">
        Closed: {reason.toLowerCase()}
      </span>
    </button>
  );
}

function Ghost({ x, y, width, bad, label }: { x: number; y: number; width: number; bad: boolean; label: string }) {
  return (
    <div
      data-ghost
      aria-hidden="true"
      className="pointer-events-none absolute z-20 transition-[left,top,width] duration-100"
      style={{ left: x, top: y, width, height: BAR_HEIGHT }}
    >
      <svg width={width} height={BAR_HEIGHT} className="absolute inset-0 overflow-visible">
        <path
          d={tagPath(width, BAR_HEIGHT, 11, 4)}
          fill={bad ? "color-mix(in srgb, #c93a57 22%, var(--page))" : "color-mix(in srgb, var(--ink) 9%, transparent)"}
          stroke={bad ? "var(--alert)" : "var(--ink)"}
          strokeWidth="1.8"
          strokeDasharray="5 4"
        />
      </svg>
      {label && (
        <span
          className={cx(
            "absolute bottom-full left-1/2 mb-1.5 -translate-x-1/2 rounded px-2 py-1 text-[0.8125rem] leading-none font-semibold whitespace-nowrap",
            bad ? "bg-[#8d1b35] text-white" : "bg-ink text-page",
          )}
        >
          {label}
        </span>
      )}
    </div>
  );
}

function HoverCard({ id, box }: { id: string; box: DOMRect }) {
  const { stays, guests, rooms, today } = useDesk();
  const stay = stays.find((s) => s.id === id);
  if (!stay) return null;
  const guest = guests.find((g) => g.id === stay.guestId);
  const room = rooms.find((r) => r.id === stay.roomId);
  const { due } = bill(stay);
  const half = 130;
  const middle = Math.max(box.left, 0) + (Math.min(box.right, innerWidth) - Math.max(box.left, 0)) / 2;
  const left = Math.max(half + 8, Math.min(innerWidth - half - 8, middle));
  const below = box.top < 250;
  return (
    <div
      aria-hidden="true"
      className="pointer-events-none fixed z-50 w-[260px] rounded-md border border-line bg-raise p-3.5 leading-snug shadow-[var(--lift)]"
      style={{
        left,
        top: below ? box.bottom + 8 : box.top - 8,
        transform: `translate(-50%, ${below ? "0" : "-100%"})`,
      }}
    >
      <p className="text-name font-semibold">{guest?.name}</p>
      <p className="mt-0.5 flex items-center gap-2 text-note text-mute">
        <ToneMark tone={stayTone(stay, today)} />
        {stayLabel(stay, today)}
      </p>
      <p className="mt-2.5">{dateRange(stay.start, stay.end)}</p>
      <p className="text-note text-mute">
        {count(nightsOf(stay), "night")}, room {room?.id}, {party(stay.adults, stay.children)}
      </p>
      {due > 0 && <p className="mt-2 text-note font-semibold">{euro(due)} still to pay</p>}
    </div>
  );
}
