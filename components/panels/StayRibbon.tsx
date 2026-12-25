"use client";

import { weekdayDate } from "@/lib/dates";
import { count, cx } from "@/lib/format";
import { nightsOf, stayTone } from "@/lib/hotel";
import { useWidth } from "@/lib/hooks";
import { tagPath } from "@/lib/shape";
import type { Day, Stay } from "@/lib/types";

const HEIGHT = 68;

/** The booking as the calendar draws it, large enough to read the dates on. */
export function StayRibbon({ stay, today }: { stay: Stay; today: Day }) {
  const [ref, width] = useWidth<HTMLDivElement>();
  return (
    <div ref={ref} className={cx("relative mt-6", `tone-${stayTone(stay, today)}`)} style={{ height: HEIGHT }}>
      {width > 0 && (
        <svg width={width} height={HEIGHT} className="absolute inset-0 overflow-visible" aria-hidden="true">
          <path
            d={tagPath(width, HEIGHT, 24, 7)}
            fill="var(--t)"
            stroke="var(--edge)"
            strokeDasharray={stay.status === "hold" ? "6 4" : undefined}
          />
          <path d={tagPath(width, HEIGHT, 24, 6, 5)} fill="none" stroke="var(--on)" strokeOpacity="0.25" />
        </svg>
      )}
      <dl className="absolute inset-0 grid grid-cols-[1fr_auto_1fr] items-center px-9 text-[var(--on)]">
        <div>
          <dt className="text-note opacity-85">Arrives</dt>
          <dd className="font-semibold">{weekdayDate(stay.start)}</dd>
        </div>
        <div className="text-center">
          <dt className="sr-only">Length</dt>
          <dd className="font-semibold">{count(nightsOf(stay), "night")}</dd>
        </div>
        <div className="text-right">
          <dt className="text-note opacity-85">Leaves</dt>
          <dd className="font-semibold">{weekdayDate(stay.end)}</dd>
        </div>
      </dl>
    </div>
  );
}
