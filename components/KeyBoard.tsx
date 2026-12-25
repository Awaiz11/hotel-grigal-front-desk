"use client";

import { useEffect, useId, useMemo, useRef, useState, type RefObject } from "react";
import { cx, surname } from "@/lib/format";
import { arrivalFor, guestInRoom, roomState, STATE_LABEL } from "@/lib/hotel";
import { KEY_LANDED } from "@/lib/keys";
import { switchLight, useNight } from "@/lib/light";
import { hangingTagPath } from "@/lib/shape";
import type { Day, Floor, Guest, Room, RoomState, Stay } from "@/lib/types";
import { useUi } from "@/lib/ui";

const TAG = hangingTagPath(46, 82, 23, 5);
const TAG_LINE = hangingTagPath(46, 82, 23, 4, 3.8);
const PER_ROW = 8;

interface Hook {
  room: Room;
  state: RoomState;
  caption: string;
  spoken: string;
}

/**
 * The board behind a hotel desk. A key on its hook means the room is there to
 * give; an empty hook shows who has the key.
 */
export function KeyBoard({
  rooms,
  stays,
  guests,
  today,
  ready,
  only,
}: {
  rooms: Room[];
  stays: Stay[];
  guests: Guest[];
  today: Day;
  ready: boolean;
  /** Show one state and dim the rest. */
  only: RoomState | null;
}) {
  const board = useRef<HTMLDivElement>(null);
  const openPanel = useUi((s) => s.openPanel);
  const airborne = useUi((s) => s.airborne);
  const curtain = useUi((s) => s.curtain);
  const hung = useSwing(board, ready && !curtain);

  const rows = useMemo(() => {
    const names = new Map(guests.map((g) => [g.id, g.name]));
    const describe = (room: Room): Hook => {
      const state = roomState(room, stays, today);
      const inside = guestInRoom(stays, room.id);
      const next = arrivalFor(stays, room.id, today);
      const who = names.get((inside ?? next)?.guestId ?? "") ?? "";
      const caption =
        state === "free"
          ? room.kind
          : state === "in" || state === "leaving" || state === "arriving"
            ? surname(who)
            : STATE_LABEL[state];
      return {
        room,
        state,
        caption,
        spoken: `${room.id} ${caption}. ${room.kind} room, ${STATE_LABEL[state].toLowerCase()}${who && state !== "free" ? `, ${who}` : ""}`,
      };
    };
    return ([4, 3, 2, 1] as Floor[]).flatMap((floor) => {
      const onFloor = rooms.filter((r) => r.floor === floor).map(describe);
      const chunks: Hook[][] = [];
      for (let i = 0; i < onFloor.length; i += PER_ROW) chunks.push(onFloor.slice(i, i + PER_ROW));
      return chunks;
    });
  }, [rooms, stays, guests, today]);

  // Before the bookings load, the empty board is already on the wall.
  const shown: (Hook | null)[][] = ready ? rows : [4, 8, 8, 8].map((n) => Array<null>(n).fill(null));

  return (
    <section aria-label="Key board" className="relative">
      <PictureLight />
      <div ref={board} data-board className="board">
        <div className="board-inner">
          {shown.map((row, r) => (
            <div key={row[0]?.room.id ?? r} className="board-row">
              <span className="board-rail" style={{ right: `${((PER_ROW - row.length) / PER_ROW) * 100}%` }} />
              {row.map((hook, i) =>
                hook ? (
                  <button
                    key={hook.room.id}
                    type="button"
                    className="hook"
                    data-room={hook.room.id}
                    data-dim={only !== null && only !== hook.state}
                    aria-label={hook.spoken}
                    onClick={() => openPanel({ type: "room", id: hook.room.id })}
                  >
                    <HookDrawing
                      hook={hook}
                      showKey={!curtain && !airborne.includes(hook.room.id)}
                      delay={hung ? null : r * 45 + i * 38}
                    />{" "}
                    <span className="mt-0.5 hidden h-[18px] max-w-full truncate px-1 text-[0.75rem] leading-[18px] sm:block" aria-hidden="true">
                      {hook.caption}
                    </span>
                  </button>
                ) : (
                  <span key={i} className="hook">
                    <svg viewBox="0 0 100 116" aria-hidden="true">
                      <BrassHook />
                    </svg>
                    <span className="mt-0.5 hidden h-[18px] sm:block" />
                  </span>
                ),
              )}
              {r === 0 && row.length <= 4 && <Plaque />}
            </div>
          ))}
        </div>
        <div className="board-glow" />
      </div>
    </section>
  );
}

function HookDrawing({ hook, showKey, delay }: { hook: Hook; showKey: boolean; delay: number | null }) {
  const { room, state } = hook;
  const away = state === "in" || state === "leaving";
  return (
    <svg viewBox="0 0 100 116" aria-hidden="true">
      <BrassHook />

      {/* The painted place where the key belongs, like the outlines on a tool wall. */}
      <g transform="translate(27 28)">
        <path data-spot={room.id} d={TAG} className="shadow-board" />
        {state === "leaving" && <path d={TAG} className="leaving-mark" />}
        {(away || !showKey) && (
          <text x="23" y="49.5" textAnchor="middle" className="door" fontSize="21" fill="#e3b5a8">
            {room.id}
          </text>
        )}
      </g>

      {!away && showKey && (
        <g
          className={cx(`tone-${state}`, delay !== null && "hang")}
          style={delay !== null ? { animationDelay: `${delay}ms` } : undefined}
        >
          <g className="swing" data-swing={room.id}>
            <g className="swing-key">
              <BrassKey />
            </g>
            <g className="swing-tag">
              <g transform="translate(27 26)">
                <path d={TAG} fill="var(--t)" stroke="var(--edge)" strokeWidth="1" />
                <path d={TAG_LINE} fill="none" stroke="var(--on)" strokeOpacity="0.32" strokeWidth="0.9" />
                <circle cx="23" cy="10.5" r="3.4" fill="var(--lacquer-deep)" />
                <text x="23" y="49.5" textAnchor="middle" className="door" fontSize="23" fill="var(--on)">
                  {room.id}
                </text>
                {state === "closed" && (
                  <path d="M12 58h22" stroke="var(--on)" strokeWidth="2.2" strokeLinecap="round" />
                )}
              </g>
            </g>
            <circle cx="50" cy="26" r="8.5" fill="none" stroke="#7a5414" strokeWidth="3.2" />
            <circle cx="50" cy="26" r="8.5" fill="none" stroke="#e2bd72" strokeWidth="1.7" />
          </g>
        </g>
      )}
      <path d="M50 9v8.5a4.5 4.5 0 0 0 7 3.4" fill="none" stroke="#e9c987" strokeWidth="2.6" strokeLinecap="round" />
    </svg>
  );
}

function BrassHook() {
  return (
    <>
      <circle cx="50" cy="7" r="5" fill="#a87a2c" />
      <circle cx="49" cy="5.8" r="2.8" fill="#f0d596" />
      <path d="M50 9v8.5a4.5 4.5 0 0 0 7 3.4" fill="none" stroke="#a87a2c" strokeWidth="3" strokeLinecap="round" />
    </>
  );
}

function BrassKey() {
  return (
    <g transform="translate(50 30) scale(1.12)">
      <path
        fillRule="evenodd"
        d="M0-4a10 10 0 0 1 3.2 19.5v35.2h8.3v4.2h-3.2v2.8h3.2v4.6H3.2V66h-6.4V15.5A10 10 0 0 1 0-4Zm0 5a5 5 0 1 0 0 10A5 5 0 0 0 0 1Z"
        fill="#cfa04c"
        stroke="#6d4a12"
        strokeWidth="0.9"
      />
      <path d="M-1.5 17v47" stroke="#f3dca3" strokeWidth="1.2" />
    </g>
  );
}

function Plaque() {
  return (
    <div className="col-span-4 flex items-start justify-end pt-[calc(var(--hook)*0.02)] pl-[calc(var(--hook)*0.3)]">
      <div className="plaque flex h-[calc(var(--hook)*0.94)] w-full flex-col items-center justify-center text-center">
        <span className="text-[length:calc(var(--hook)*0.3)] leading-none font-bold [font-stretch:118%]">Hotel Grigal</span>
        <span className="mt-[calc(var(--hook)*0.075)] text-[length:max(9px,calc(var(--hook)*0.145))] leading-none font-medium">
          Sliema, Malta
        </span>
      </div>
    </div>
  );
}

function PictureLight() {
  const night = useNight();
  const shade = useId();
  return (
    <button
      type="button"
      className="absolute -top-[13px] left-1/2 z-10 -translate-x-1/2 rounded-md p-1 focus-visible:outline-offset-0"
      aria-label={night ? "Turn off the board light for the day" : "Turn on the board light for the night"}
      title={night ? "Switch to day" : "Switch to night"}
      onClick={(event) => switchLight(event.currentTarget)}
    >
      <svg width="176" height="30" viewBox="0 0 176 30" aria-hidden="true">
        <defs>
          <linearGradient id={shade} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#f0d596" />
            <stop offset="0.45" stopColor="#c0923f" />
            <stop offset="1" stopColor="#6d4a12" />
          </linearGradient>
        </defs>
        <path d="M82 6V1.5h12V6" fill="#8a611d" />
        <rect x="3" y="5" width="170" height="13" rx="6.5" fill={`url(#${shade})`} />
        <rect x="12" y="17" width="152" height="4" rx="2" fill={night ? "#ffe9b8" : "#5c3c0c"} />
        {night && <rect x="8" y="17" width="160" height="9" rx="4.5" fill="#ffd382" opacity="0.4" />}
      </svg>
    </button>
  );
}

/* --------------------------------------------------------------- movement */

const STIFFNESS = 52;
const FRICTION = 1.7;
const LIMIT = 26;

/**
 * Each hanging key is a small pendulum. Brushing the board with a pointer sets
 * the keys swinging, and a returned key swings when it lands on its hook.
 * Returns true once the keys have been hung up for the first time.
 */
function useSwing(board: RefObject<HTMLDivElement | null>, active: boolean) {
  const [hung, setHung] = useState(false);

  useEffect(() => {
    if (!active) return;
    const timer = setTimeout(() => setHung(true), 1100);
    return () => clearTimeout(timer);
  }, [active]);

  useEffect(() => {
    const element = board.current;
    if (!element || !active || matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    const swings = new Map<string, { angle: number; speed: number }>();
    let frame = 0;
    let last = 0;

    const tick = (now: number) => {
      const dt = Math.min(0.032, (now - last) / 1000 || 0.016);
      last = now;
      for (const [id, s] of swings) {
        s.speed += (-STIFFNESS * s.angle - FRICTION * s.speed) * dt;
        s.angle = Math.max(-LIMIT, Math.min(LIMIT, s.angle + s.speed * dt));
        const resting = Math.abs(s.angle) < 0.04 && Math.abs(s.speed) < 0.4;
        if (resting) swings.delete(id);
        element
          .querySelector<SVGGElement>(`[data-swing="${id}"]`)
          ?.style.setProperty("--a", resting ? "0deg" : `${s.angle.toFixed(2)}deg`);
      }
      frame = swings.size ? requestAnimationFrame(tick) : 0;
    };

    const push = (id: string, speed: number) => {
      const s = swings.get(id) ?? { angle: 0, speed: 0 };
      s.speed = Math.max(-210, Math.min(210, s.speed + speed));
      swings.set(id, s);
      if (!frame) {
        last = performance.now();
        frame = requestAnimationFrame(tick);
      }
    };

    const brush = (event: PointerEvent) => {
      const room = (event.target as Element).closest<HTMLElement>("[data-room]")?.dataset.room;
      if (room && event.movementX) push(room, Math.max(-60, Math.min(60, event.movementX * -5)));
    };
    const land = (event: Event) => push((event as CustomEvent<string>).detail, -170);

    // The first swing, as the keys settle on their hooks.
    const settle = setTimeout(() => {
      element.querySelectorAll<SVGGElement>("[data-swing]").forEach((key, i) => {
        push(key.dataset.swing!, (i % 2 ? 1 : -1) * (34 + (i % 4) * 9));
      });
    }, 260);

    element.addEventListener("pointermove", brush);
    window.addEventListener(KEY_LANDED, land);
    return () => {
      clearTimeout(settle);
      cancelAnimationFrame(frame);
      element.removeEventListener("pointermove", brush);
      window.removeEventListener(KEY_LANDED, land);
    };
  }, [board, active]);

  return hung;
}
