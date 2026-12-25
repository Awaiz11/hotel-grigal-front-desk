"use client";

import { memo } from "react";
import { cx } from "@/lib/format";
import { tagPath } from "@/lib/shape";
import type { Tone } from "@/lib/types";
import { BAR_HEIGHT } from "./layout";
import { heldTransform } from "./useStayDrag";

const TIP = 11;

export interface BarProps {
  id: string;
  label: string;
  spoken: string;
  tone: Tone;
  x: number;
  y: number;
  width: number;
  /** Which ends can be pulled to change the nights. */
  grips: "both" | "end" | "none";
  movable: boolean;
  /** Runs under the room column, so its name follows the edge. */
  crossing: boolean;
  tabStop: boolean;
  /** Order in which the bar slides on when the calendar opens. */
  order: number;
  held?: { dx: number; dy: number; tilt: number } | null;
}

/** One booking: a key tag that covers the nights of the stay. */
export const Bar = memo(function Bar({
  id,
  label,
  spoken,
  tone,
  x,
  y,
  width,
  grips,
  movable,
  crossing,
  tabStop,
  order,
  held,
}: BarProps) {
  const roomy = width > 46;
  return (
    <div
      role="button"
      tabIndex={tabStop ? 0 : -1}
      data-bar={id}
      data-held={held ? true : undefined}
      aria-label={spoken}
      aria-describedby={movable ? "bar-help" : undefined}
      className={cx("bar bar-enter", `tone-${tone}`, movable ? "cursor-grab" : "cursor-pointer")}
      style={{
        left: x,
        top: y,
        width,
        animationDelay: `${Math.min(order, 16) * 22}ms`,
        transform: held ? heldTransform(held) : undefined,
      }}
    >
      <svg className="plate" width={width} height={BAR_HEIGHT} aria-hidden="true">
        <path d={tagPath(width, BAR_HEIGHT, TIP, 4)} />
        {roomy && <circle className="hole" cx="13" cy={BAR_HEIGHT / 2} r="2.6" />}
      </svg>
      {roomy && (
        <span
          // Every sticky element is a layer of its own, so only the bars that need it get one.
          className={cx("block w-fit truncate text-[0.8125rem] leading-[30px] font-semibold", crossing ? "sticky" : "relative")}
          style={{
            left: crossing ? "calc(var(--side) + 12px)" : undefined,
            marginLeft: 22,
            maxWidth: crossing
              ? `min(${width - 34}px, calc(${Math.round(x + width) - 26}px - var(--from, 0px)))`
              : width - 34,
          }}
        >
          {label}
        </span>
      )}
      {grips === "both" && <span className="grip left-0" data-grip="start" />}
      {grips !== "none" && <span className="grip right-0" data-grip="end" />}
    </div>
  );
});
