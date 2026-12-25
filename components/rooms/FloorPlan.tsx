"use client";

import type { ReactNode } from "react";
import { surname } from "@/lib/format";
import { arrivalFor, guestInRoom, roomState, STATE_LABEL } from "@/lib/hotel";
import { tagPath } from "@/lib/shape";
import { useDesk } from "@/lib/store";
import type { Floor, Room } from "@/lib/types";
import { useUi } from "@/lib/ui";

/* The building faces the sea at the top of the drawing. The stairs and the lift
   stand in the same place on every floor.                                      */

interface Spot {
  x: number;
  y: number;
  w: number;
  h: number;
  /** Middle of the door on the corridor wall. */
  door: number;
}

const NORMAL_FLOOR: Record<number, Spot> = {
  1: { x: 20, y: 62, w: 220, h: 158, door: 206 },
  2: { x: 240, y: 62, w: 160, h: 158, door: 272 },
  3: { x: 400, y: 62, w: 160, h: 158, door: 432 },
  4: { x: 560, y: 62, w: 160, h: 158, door: 592 },
  5: { x: 720, y: 62, w: 220, h: 158, door: 754 },
  6: { x: 20, y: 268, w: 210, h: 138, door: 196 },
  7: { x: 230, y: 268, w: 140, h: 138, door: 262 },
  8: { x: 690, y: 268, w: 250, h: 138, door: 724 },
};

const TOP_FLOOR: Record<number, Spot> = {
  1: { x: 20, y: 92, w: 230, h: 128, door: 216 },
  2: { x: 250, y: 92, w: 230, h: 128, door: 446 },
  3: { x: 480, y: 92, w: 230, h: 128, door: 514 },
  4: { x: 710, y: 92, w: 230, h: 128, door: 744 },
};

export function spotFor(room: Room): Spot | undefined {
  const door = Number(room.id.slice(1));
  return (room.floor === 4 ? TOP_FLOOR : NORMAL_FLOOR)[door];
}

export function FloorPlan({
  floor,
  near,
  onNear,
}: {
  floor: Floor;
  /** The room pointed at in the list beside the plan. */
  near: string | null;
  onNear: (roomId: string | null) => void;
}) {
  const rooms = useDesk((s) => s.rooms).filter((r) => r.floor === floor);
  const top = floor === 4;
  return (
    <svg viewBox="0 0 960 428" className="block w-full min-w-[720px]" role="group" aria-label={`Plan of floor ${floor}`}>
      <Sea />
      {top ? <Terraces /> : <Balconies />}
      <Corridor />
      <Core />
      {top ? <TopService /> : <Linen />}
      {rooms.map((room) => {
        const spot = spotFor(room);
        return spot ? (
          <PlanRoom key={room.id} room={room} spot={spot} near={near === room.id} onNear={onNear} />
        ) : null;
      })}
    </svg>
  );
}

/* ----------------------------------------------------------------- room */

const DOOR = 30;

function PlanRoom({
  room,
  spot,
  near,
  onNear,
}: {
  room: Room;
  spot: Spot;
  near: boolean;
  onNear: (roomId: string | null) => void;
}) {
  const { stays, guests, today } = useDesk();
  const openPanel = useUi((s) => s.openPanel);
  const open = () => openPanel({ type: "room", id: room.id });

  const state = roomState(room, stays, today);
  const who = guestInRoom(stays, room.id) ?? arrivalFor(stays, room.id, today);
  const name = guests.find((g) => g.id === who?.guestId)?.name;
  const caption =
    state === "in" || state === "leaving" || state === "arriving"
      ? surname(name ?? "")
      : state === "dirty"
        ? "To clean"
        : STATE_LABEL[state];

  const { x, y, w, h, door } = spot;
  const above = y < 220;
  const wall = above ? y + h : y;
  // The door hangs from the side nearer the corner and opens into the room.
  const hingeRight = door > x + w / 2;
  const hinge = door + (hingeRight ? DOOR / 2 : -DOOR / 2);
  const swing = (hingeRight ? 1 : -1) * (above ? 78 : -78);
  // Small rooms have the bed on the left, so the tag moves over a little.
  const middle = x + w / 2 + (w <= 160 && !room.beds.startsWith("Two") ? 13 : 0);
  const labelY = above ? y + 46 : y + h - 72;

  return (
    <g
      className={`plan-room tone-${state}`}
      role="button"
      tabIndex={0}
      data-near={near}
      aria-label={`${room.id} ${caption}. ${room.kind} room, ${STATE_LABEL[state].toLowerCase()}${name && state !== "free" ? `, ${name}` : ""}`}
      onClick={open}
      onKeyDown={(event) => {
        if (event.key !== "Enter" && event.key !== " ") return;
        event.preventDefault();
        open();
      }}
      onPointerEnter={() => onNear(room.id)}
      onPointerLeave={() => onNear(null)}
      onFocus={() => onNear(room.id)}
      onBlur={() => onNear(null)}
    >
      <rect className="floor" x={x} y={y} width={w} height={h} />
      <g stroke="var(--ink)" strokeOpacity="0.38" strokeWidth="1.3" fill="none">
        <Furniture room={room} spot={spot} />
      </g>

      <rect x={x} y={y} width={w} height={h} fill="none" stroke="var(--ink)" strokeWidth="4" />
      <Windows room={room} spot={spot} />

      {/* Doorway */}
      <rect x={door - DOOR / 2} y={wall - 3} width={DOOR} height="6" fill="var(--sheet)" />
      <path
        d={`M${hinge} ${wall + (above ? -DOOR : DOOR)}A${DOOR} ${DOOR} 0 0 ${hingeRight === above ? 0 : 1} ${hinge + (hingeRight ? -DOOR : DOOR)} ${wall}`}
        fill="none"
        stroke="var(--ink)"
        strokeOpacity="0.28"
        strokeWidth="1"
      />
      <line
        className="leaf"
        x1={hinge}
        y1={wall}
        x2={hinge + (hingeRight ? -DOOR : DOOR)}
        y2={wall}
        stroke="var(--ink)"
        strokeWidth="3"
        style={{ transformOrigin: `${hinge}px ${wall}px`, ["--swing" as string]: `${swing}deg` }}
      />

      {/* Its key tag */}
      <g transform={`translate(${middle - 34} ${labelY})`}>
        <path d={tagPath(68, 30, 12, 4)} fill="var(--t)" stroke="var(--edge)" strokeWidth="1.2" />
        <text x="34" y="21.5" textAnchor="middle" className="door" fontSize="19" fill="var(--on)">
          {room.id}
        </text>
      </g>{" "}
      <text x={middle} y={labelY + 47} textAnchor="middle" fontSize="14" fontWeight="600" fill="var(--ink)">
        {caption}
      </text>

      <rect className="focus-line" x={x + 6} y={y + 6} width={w - 12} height={h - 12} rx="2" />
    </g>
  );
}

function Windows({ room, spot }: { room: Room; spot: Spot }) {
  const { x, y, w, h } = spot;
  const outer = spot.y < 220 ? y : y + h;
  const wide = Math.min(96, w * 0.52);
  const middle = x + w / 2;
  return (
    <g>
      <rect x={middle - wide / 2} y={outer - 3} width={wide} height="6" fill="var(--raise)" stroke="var(--ink)" strokeWidth="1.2" />
      <line x1={middle - wide / 2} x2={middle + wide / 2} y1={outer} y2={outer} stroke="var(--ink)" strokeWidth="1.2" />
      {room.side === "Sea" && <line x1={middle} x2={middle} y1={outer - 3} y2={outer + 3} stroke="var(--ink)" strokeWidth="1.2" />}
    </g>
  );
}

function Bed({ x, y, w, flip }: { x: number; y: number; w: number; flip?: boolean }) {
  const h = 56;
  const pillowY = flip ? y + h - 14 : y + 5;
  return (
    <>
      <rect x={x} y={y} width={w} height={h} rx="3" />
      {w > 40 ? (
        <>
          <rect x={x + 5} y={pillowY} width={w / 2 - 7} height="9" rx="2" />
          <rect x={x + w / 2 + 2} y={pillowY} width={w / 2 - 7} height="9" rx="2" />
        </>
      ) : (
        <rect x={x + 5} y={pillowY} width={w - 10} height="9" rx="2" />
      )}
      <line x1={x} x2={x + w} y1={flip ? y + h - 19 : y + 19} y2={flip ? y + h - 19 : y + 19} />
    </>
  );
}

function Furniture({ room, spot }: { room: Room; spot: Spot }) {
  const { x, y, w, h, door } = spot;
  const above = y < 220;
  // The bathroom takes the corridor corner away from the door.
  const bathLeft = door > x + w / 2;
  const bathW = 52;
  const bathH = 46;
  const bathX = bathLeft ? x + 2 : x + w - bathW - 2;
  const bathY = above ? y + h - bathH - 2 : y + 2;
  const bedY = above ? y + 12 : y + h - 68;

  return (
    <>
      <rect x={bathX} y={bathY} width={bathW} height={bathH} />
      <rect x={bathX + (bathLeft ? 5 : 27)} y={bathY + 5} width="20" height="20" rx="2" />
      <circle cx={bathX + (bathLeft ? 39 : 13)} cy={bathY + 14} r="6" />

      {room.kind === "Single" && <Bed x={x + 14} y={bedY} w={28} flip={!above} />}
      {room.kind === "Double" &&
        (room.beds.startsWith("Two") ? (
          <>
            <Bed x={x + w - 44} y={bedY} w={28} flip={!above} />
            <Bed x={x + w - 80} y={bedY} w={28} flip={!above} />
          </>
        ) : (
          <Bed x={x + 14} y={bedY} w={50} flip={!above} />
        ))}
      {room.kind === "Sea view" &&
        (room.beds.startsWith("Two") ? (
          <>
            <Bed x={x + 8} y={bedY + 6} w={26} />
            <Bed x={x + w - 34} y={bedY + 6} w={26} />
          </>
        ) : w > 180 ? (
          <>
            <Bed x={x + w - 64} y={bedY} w={50} />
            <rect x={x + 12} y={bedY + 10} width="20" height="54" rx="4" />
          </>
        ) : (
          <>
            <Bed x={x + 8} y={bedY + 4} w={42} />
            <circle cx={x + w - 24} cy={bedY + 26} r="10" />
          </>
        ))}
      {room.kind === "Family" && (
        <>
          <Bed x={x + 12} y={bedY} w={50} />
          <Bed x={x + w - 36} y={bedY} w={26} />
          <Bed x={x + w - 68} y={bedY} w={26} />
        </>
      )}
      {room.kind === "Suite" && (
        <>
          <Bed x={x + 14} y={bedY} w={56} />
          <rect x={x + w - 38} y={bedY + 2} width="22" height="58" rx="4" />
          <circle cx={x + w - 58} cy={bedY + 30} r="10" />
        </>
      )}
    </>
  );
}

/* ------------------------------------------------------------- building */

const thin = { fill: "none", stroke: "var(--ink)", strokeWidth: 1.3, strokeOpacity: 0.42 } as const;

function Label({ x, y, children }: { x: number; y: number; children: ReactNode }) {
  return (
    <text x={x} y={y} textAnchor="middle" fontSize="13" fill="var(--mute)">
      {children}
    </text>
  );
}

function Sea() {
  const wave = (y: number, shift: number) =>
    `M${20 + shift} ${y}` + Array.from({ length: 13 }, () => "q9 -6 18 0t18 0").join(" m34 0 ");
  return (
    <g fill="none" stroke="var(--series)" strokeOpacity="0.5" strokeWidth="1.6" strokeLinecap="round">
      <path d={wave(9, 0)} />
      <path d={wave(20, 30)} />
    </g>
  );
}

function Balconies() {
  return (
    <g {...thin}>
      {[1, 2, 3, 4, 5].map((n) => {
        const { x, w } = NORMAL_FLOOR[n];
        const wide = Math.min(118, w * 0.7);
        const left = x + (w - wide) / 2;
        return (
          <g key={n}>
            <rect x={left} y="38" width={wide} height="22" />
            <path d={Array.from({ length: Math.floor(wide / 8) }, (_, i) => `M${left + 4 + i * 8} 38v5`).join("")} />
          </g>
        );
      })}
    </g>
  );
}

function Terraces() {
  return (
    <g {...thin}>
      {[1, 2, 3, 4].map((n) => {
        const { x, w } = TOP_FLOOR[n];
        return (
          <g key={n}>
            <rect x={x + 2} y="38" width={w - 4} height="52" />
            <rect x={x + 26} y="48" width="18" height="34" rx="3" />
            <rect x={x + 52} y="48" width="18" height="34" rx="3" />
            <circle cx={x + w - 40} cy="65" r="13" />
            <circle cx={x + w - 40} cy="65" r="3" />
          </g>
        );
      })}
    </g>
  );
}

function Corridor() {
  return (
    <g>
      <rect x="20" y="220" width="920" height="48" fill="var(--sheet)" />
      <path d="M20 220v48M940 220v48" stroke="var(--ink)" strokeWidth="4" />
    </g>
  );
}

function Core() {
  return (
    <g>
      <rect x="370" y="268" width="110" height="138" fill="var(--sheet)" {...{ stroke: "var(--ink)", strokeWidth: 4 }} />
      <path d={Array.from({ length: 9 }, (_, i) => `M374 ${300 + i * 11.5}h50M428 ${300 + i * 11.5}h48`).join("")} {...thin} />
      <path d="M426 296v94" {...thin} strokeOpacity={0.7} />
      <Label x={425} y={288}>
        Stairs
      </Label>
      <rect x="480" y="268" width="70" height="74" fill="var(--sheet)" stroke="var(--ink)" strokeWidth="4" />
      <path d="M490 278l50 54M540 278l-50 54" {...thin} />
      <rect x="497" y="265" width="36" height="6" fill="var(--sheet)" />
      <path d="M515 265v6" stroke="var(--ink)" strokeWidth="1.5" />
      <rect x="480" y="342" width="70" height="64" fill="var(--sheet)" stroke="var(--ink)" strokeWidth="4" />
      <Label x={515} y={379}>
        Lift
      </Label>
    </g>
  );
}

function Linen() {
  return (
    <g>
      <rect x="550" y="268" width="140" height="138" fill="var(--sheet)" stroke="var(--ink)" strokeWidth="4" />
      <path d="M560 278h22v118h-22ZM560 307h22M560 337h22M560 366h22M658 278h22v118h-22ZM658 307h22M658 337h22M658 366h22" {...thin} />
      <rect x="604" y="265" width="30" height="6" fill="var(--sheet)" />
      <Label x={620} y={342}>
        Linen
      </Label>
    </g>
  );
}

function TopService() {
  return (
    <g>
      <rect x="20" y="268" width="350" height="138" fill="var(--sheet)" stroke="var(--ink)" strokeWidth="4" />
      <g {...thin}>
        {[0, 1, 2, 3].map((i) => (
          <g key={i}>
            <circle cx={66 + i * 76} cy="366" r="15" />
            <circle cx={66 + i * 76} cy="342" r="4" />
            <circle cx={66 + i * 76} cy="390" r="4" />
            <circle cx={42 + i * 76} cy="366" r="4" />
            <circle cx={90 + i * 76} cy="366" r="4" />
          </g>
        ))}
        <rect x="32" y="278" width="150" height="18" rx="2" />
      </g>
      <rect x="302" y="265" width="40" height="6" fill="var(--sheet)" />
      <Label x={246} y={320}>
        Breakfast room
      </Label>
      <rect x="552" y="270" width="386" height="134" {...thin} strokeDasharray="7 5" />
      <g {...thin}>
        {[590, 650, 860, 906].map((x, i) => (
          <g key={x}>
            <circle cx={x} cy={i % 2 ? 380 : 296} r="12" />
            <path d={`M${x - 8} ${i % 2 ? 380 : 296}h16M${x} ${i % 2 ? 372 : 288}v16`} />
          </g>
        ))}
        <rect x="704" y="352" width="96" height="34" rx="4" />
      </g>
      <Label x={752} y={332}>
        Roof terrace
      </Label>
    </g>
  );
}
