import { cx } from "@/lib/format";
import { hangingTagPath, tagPath } from "@/lib/shape";
import type { Tone } from "@/lib/types";

const WIDTH = 44;
const HEIGHT = 76;
const PLATE = hangingTagPath(WIDTH, HEIGHT, 21, 5);
const ENGRAVED = hangingTagPath(WIDTH, HEIGHT, 21, 4, 3.6);

/** A room's key tag, as it hangs on the board or sits next to a guest. */
export function KeyTag({
  number,
  tone,
  size = 34,
  empty = false,
  className,
}: {
  number: string;
  tone: Tone;
  size?: number;
  /** Only the outline: the key is somewhere else. */
  empty?: boolean;
  className?: string;
}) {
  return (
    <svg
      viewBox={`-1 -1 ${WIDTH + 2} ${HEIGHT + 2}`}
      width={size}
      height={(size * (HEIGHT + 2)) / (WIDTH + 2)}
      className={cx("block shrink-0", `tone-${tone}`, className)}
      aria-hidden="true"
    >
      {empty ? (
        <path d={PLATE} fill="none" stroke="var(--mute)" strokeOpacity="0.55" strokeDasharray="4 3.5" strokeWidth="1.3" />
      ) : (
        <>
          <path d={PLATE} fill="var(--t)" stroke="var(--edge)" strokeWidth="1.1" strokeDasharray={tone === "hold" ? "4 3" : undefined} />
          <path d={ENGRAVED} fill="none" stroke="var(--on)" strokeOpacity="0.28" strokeWidth="0.9" />
          <circle cx={WIDTH / 2} cy="11" r="3.1" fill="var(--page)" stroke="var(--edge)" strokeWidth="0.8" />
        </>
      )}
      <text
        x={WIDTH / 2}
        y="48.5"
        textAnchor="middle"
        className="door"
        fontSize="22"
        fill={empty ? "var(--mute)" : "var(--on)"}
      >
        {number}
      </text>
    </svg>
  );
}

/** A small tag on its side, used as the colour key beside a word. */
export function ToneMark({ tone, className }: { tone: Tone; className?: string }) {
  return (
    <svg viewBox="-1 -1 24 12" width="22" height="11" className={cx("shrink-0", `tone-${tone}`, className)} aria-hidden="true">
      <path
        d={tagPath(22, 10, 5, 2)}
        fill="var(--t)"
        stroke="var(--edge)"
        strokeWidth="1.1"
        strokeDasharray={tone === "hold" ? "3 2" : undefined}
      />
    </svg>
  );
}
