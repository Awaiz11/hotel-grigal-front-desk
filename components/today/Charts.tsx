"use client";

import { useMemo, useState } from "react";
import { partsOf, shortDate, weekdayDate, weekdayName } from "@/lib/dates";
import { count, euro } from "@/lib/format";
import { isActive, soldRooms, takingsFor } from "@/lib/hotel";
import { useWidth } from "@/lib/hooks";
import { useDesk } from "@/lib/store";
import type { Source } from "@/lib/types";
import { ChartFrame, Readout } from "./ChartFrame";

const HEIGHT = 230;
const AXIS = 40;
const LEFT = 30;

/* ------------------------------------------------------------- how full */

export function Fullness() {
  const { rooms, stays, today } = useDesk();
  const [ref, width] = useWidth<HTMLDivElement>();
  const [at, setAt] = useState<number | null>(null);
  const narrow = width < 560;

  const nights = useMemo(() => {
    const from = narrow ? -3 : -7;
    const to = narrow ? 10 : 13;
    return Array.from({ length: to - from + 1 }, (_, i) => {
      const day = today + from + i;
      return { day, sold: soldRooms(stays, day) };
    });
  }, [stays, today, narrow]);

  const total = rooms.length || 28;
  const ahead = nights.filter((n) => n.day > today);
  const fullest = ahead.reduce((best, n) => (n.sold > best.sold ? n : best), ahead[0]);

  const plot = HEIGHT - AXIS;
  const band = Math.max(0, (width - LEFT) / nights.length);
  const bar = Math.min(24, band * 0.62);
  const y = (sold: number) => plot - (sold / total) * (plot - 16);
  const ticks = [0, 0.5, 1].map((share) => Math.round(total * share));
  const seen = at !== null ? nights[at] : null;

  return (
    <ChartFrame
      title="How full we are"
      finding={
        fullest
          ? `The fullest night ahead is ${weekdayName(fullest.day)} ${shortDate(fullest.day)}, with ${fullest.sold} of ${total} rooms taken.`
          : ""
      }
      head={["Night", "Rooms taken", "Share"]}
      rows={nights.map((n) => [weekdayDate(n.day), `${n.sold} of ${total}`, `${Math.round((n.sold / total) * 100)}%`])}
    >
      <div ref={ref} className="relative" onPointerLeave={() => setAt(null)}>
        <svg width={width} height={HEIGHT} role="img" aria-label="Rooms taken for each night, one column a night" className="block overflow-visible">
          {ticks.map((tick, i) => (
            <g key={i}>
              <line x1={LEFT} x2={width} y1={y(tick)} y2={y(tick)} stroke="var(--line)" strokeWidth="1" shapeRendering="crispEdges" />
              <text x={LEFT - 8} y={y(tick) + 4} textAnchor="end" className="fill-mute text-[12px] tabular-nums">
                {tick}
              </text>
            </g>
          ))}
          {nights.map((night, i) => {
            const x = LEFT + band * i + (band - bar) / 2;
            const top = y(night.sold);
            const isToday = night.day === today;
            const p = partsOf(night.day);
            return (
              <g key={night.day}>
                {night.sold > 0 && (
                  <path
                    d={`M${x} ${plot}V${top + 4}Q${x} ${top} ${x + 4} ${top}H${x + bar - 4}Q${x + bar} ${top} ${x + bar} ${top + 4}V${plot}Z`}
                    fill={night.day < today ? "var(--series-past)" : "var(--series)"}
                    opacity={at === null || at === i ? 1 : 0.55}
                    className="transition-opacity"
                  />
                )}
                {isToday && at === null && (
                  <text x={x + bar / 2} y={top - 7} textAnchor="middle" className="fill-ink text-[13px] font-semibold">
                    {night.sold}
                  </text>
                )}
                <text
                  x={x + bar / 2}
                  y={plot + 17}
                  textAnchor="middle"
                  className={`text-[12px] tabular-nums ${isToday ? "fill-ink font-bold" : "fill-mute"}`}
                >
                  {p.date}
                </text>
                {(isToday || ((p.date === 1 || i === 0) && Math.abs(night.day - today) > 2)) && (
                  <text
                    x={i === 0 ? x : x + bar / 2}
                    y={plot + 34}
                    textAnchor={i === 0 ? "start" : "middle"}
                    className={`text-[12px] ${isToday ? "fill-ink font-bold" : "fill-mute"}`}
                  >
                    {isToday ? "Tonight" : shortDate(night.day).split(" ")[1]}
                  </text>
                )}
                <rect
                  x={LEFT + band * i}
                  y={0}
                  width={band}
                  height={HEIGHT}
                  fill="transparent"
                  tabIndex={0}
                  role="graphics-symbol"
                  aria-label={`${weekdayDate(night.day)}, ${night.sold} of ${total} rooms`}
                  onPointerEnter={() => setAt(i)}
                  onFocus={() => setAt(i)}
                  onBlur={() => setAt(null)}
                  className="outline-none"
                />
              </g>
            );
          })}
        </svg>
        {seen && (
          <Readout x={LEFT + band * (at! + 0.5)} y={y(seen.sold)} width={width}>
            <strong className="text-ui">
              {seen.sold} of {total} rooms
            </strong>
            <span className="block text-mute">
              {seen.day === today ? "Tonight" : weekdayDate(seen.day)}, {Math.round((seen.sold / total) * 100)}% full
            </span>
          </Readout>
        )}
      </div>
    </ChartFrame>
  );
}

/* -------------------------------------------------------------- takings */

const SPAN = 30;

export function Takings() {
  const { stays, today, ready } = useDesk();
  const [ref, width] = useWidth<HTMLDivElement>();
  const [at, setAt] = useState<number | null>(null);

  const { nights, total, change, usual, best } = useMemo(() => {
    // Tonight is still being sold, so the last full night is yesterday.
    const read = (from: number) =>
      Array.from({ length: SPAN }, (_, i) => ({ day: from + i, amount: takingsFor(stays, from + i, today) }));
    const now = read(today - SPAN);
    const add = (list: typeof now) => list.reduce((sum, n) => sum + n.amount, 0);
    const before = add(read(today - SPAN * 2)) || 1;
    return {
      nights: now,
      total: add(now),
      change: Math.round((add(now) / before - 1) * 100),
      usual: Math.round(before / SPAN),
      best: now.reduce((top, n) => (n.amount > top.amount ? n : top)),
    };
  }, [stays, today]);

  const left = 42;
  const right = 8;
  const plot = HEIGHT - AXIS;
  const step = [500, 1000, 2000, 5000].find((s) => best.amount / s <= 5) ?? 5000;
  const ceiling = Math.max(step, Math.ceil(best.amount / step) * step);
  const x = (i: number) => left + (i / (SPAN - 1)) * Math.max(0, width - left - right);
  const y = (value: number) => plot - (value / ceiling) * (plot - 16);
  const line = nights.map((n, i) => `${i ? "L" : "M"}${x(i).toFixed(1)} ${y(n.amount).toFixed(1)}`).join("");
  const ticks = Array.from({ length: Math.round(ceiling / step) + 1 }, (_, i) => i * step);
  const shown = at ?? SPAN - 1;

  return (
    <ChartFrame
      title="Takings, last 30 nights"
      finding={`${euro(total)}, ${change === 0 ? "the same as" : `${Math.abs(change)}% ${change > 0 ? "more" : "less"} than`} the 30 nights before. The best night was ${weekdayName(best.day)} ${shortDate(best.day)}.`}
      head={["Night", "Takings"]}
      rows={[...nights.map((n) => [weekdayDate(n.day), euro(n.amount)]), ["Average of the 30 nights before", euro(usual)]]}
    >
      <div className="mb-3 flex flex-wrap gap-x-6 gap-y-1 text-note text-mute">
        <span className="flex items-center gap-2">
          <svg width="20" height="4" aria-hidden="true">
            <path d="M1 2h18" stroke="var(--series)" strokeWidth="2.5" strokeLinecap="round" />
          </svg>
          Each night
        </span>
        <span className="flex items-center gap-2">
          <svg width="20" height="4" aria-hidden="true">
            <path d="M0 2h20" stroke="var(--mute)" strokeWidth="1.5" strokeDasharray="6 4" />
          </svg>
          Average of the 30 nights before, {euro(usual)}
        </span>
      </div>
      <div
        ref={ref}
        className="relative"
        onPointerMove={(event) => {
          const box = event.currentTarget.getBoundingClientRect();
          const share = (event.clientX - box.left - left) / Math.max(1, width - left - right);
          setAt(Math.max(0, Math.min(SPAN - 1, Math.round(share * (SPAN - 1)))));
        }}
        onPointerLeave={() => setAt(null)}
      >
        <svg
          width={width}
          height={HEIGHT}
          role="img"
          tabIndex={0}
          aria-label="Takings for each night. Use the left and right arrow keys to read them one by one."
          className="block overflow-visible rounded"
          onFocus={() => setAt(SPAN - 1)}
          onBlur={() => setAt(null)}
          onKeyDown={(event) => {
            const move = { ArrowLeft: -1, ArrowRight: 1 }[event.key];
            if (!move) return;
            event.preventDefault();
            setAt((i) => Math.max(0, Math.min(SPAN - 1, (i ?? SPAN - 1) + move)));
          }}
        >
          {ticks.map((tick, i) => (
            <g key={i}>
              <line x1={left} x2={width} y1={y(tick)} y2={y(tick)} stroke="var(--line)" shapeRendering="crispEdges" />
              <text x={left - 8} y={y(tick) + 4} textAnchor="end" className="fill-mute text-[12px] tabular-nums">
                {euro(tick)}
              </text>
            </g>
          ))}
          {width > 0 && ready && (
            <>
              <path d={`${line}L${x(SPAN - 1)} ${plot}L${x(0)} ${plot}Z`} fill="var(--series)" opacity="0.12" />
              <line x1={left} x2={width} y1={y(usual)} y2={y(usual)} stroke="var(--mute)" strokeWidth="1.5" strokeDasharray="6 4" />
              <path d={line} fill="none" stroke="var(--series)" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
              {at !== null && <line x1={x(at)} x2={x(at)} y1={8} y2={plot} stroke="var(--mute)" shapeRendering="crispEdges" />}
              <circle cx={x(shown)} cy={y(nights[shown].amount)} r="5.5" fill="var(--series)" stroke="var(--page)" strokeWidth="2" />
              {[0, 10, 20, SPAN - 1].map((i) => (
                <text
                  key={i}
                  x={x(i)}
                  y={plot + 17}
                  textAnchor={i === 0 ? "start" : i === SPAN - 1 ? "end" : "middle"}
                  className="fill-mute text-[12px] tabular-nums"
                >
                  {i === SPAN - 1 ? "Last night" : shortDate(nights[i].day)}
                </text>
              ))}
            </>
          )}
        </svg>
        {at !== null && (
          <Readout x={x(at)} y={y(nights[at].amount)} width={width}>
            <strong className="text-ui">{euro(nights[at].amount)}</strong>
            <span className="block text-mute">{at === SPAN - 1 ? "Last night" : weekdayDate(nights[at].day)}</span>
          </Readout>
        )}
      </div>
    </ChartFrame>
  );
}

/* --------------------------------------------- where bookings come from */

export function Sources() {
  const stays = useDesk((s) => s.stays);

  const { rows, direct } = useMemo(() => {
    const tally = new Map<Source, number>();
    for (const stay of stays) {
      if (isActive(stay)) tally.set(stay.source, (tally.get(stay.source) ?? 0) + 1);
    }
    const all = [...tally.values()].reduce((a, b) => a + b, 0) || 1;
    return {
      rows: [...tally].sort((a, b) => b[1] - a[1]).map(([source, n]) => ({ source, n, share: n / all })),
      direct: Math.round((1 - (tally.get("Agency") ?? 0) / all) * 100),
    };
  }, [stays]);
  const most = rows[0]?.n ?? 1;

  return (
    <ChartFrame
      title="Where bookings come from"
      finding={`${direct}% come straight to us, with no agency fee.`}
      head={["Source", "Bookings", "Share"]}
      rows={rows.map((r) => [r.source, r.n, `${Math.round(r.share * 100)}%`])}
    >
      <ul className="space-y-3">
        {rows.map((row) => (
          <li
            key={row.source}
            className="grid grid-cols-[72px_1fr] items-center gap-3"
            title={`${count(row.n, "booking")}, ${Math.round(row.share * 100)}%`}
          >
            <span>{row.source}</span>
            <span className="flex items-center gap-2.5">
              <span
                className="h-5 rounded-r-[4px] bg-series"
                style={{ width: `calc((100% - 44px) * ${row.n / most})` }}
              />
              <span className="font-semibold tabular-nums">{row.n}</span>
            </span>
          </li>
        ))}
      </ul>
    </ChartFrame>
  );
}
