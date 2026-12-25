"use client";

import { AnimatePresence, motion } from "motion/react";
import { useMemo, useState } from "react";
import { count, cx, euro, party, surname } from "@/lib/format";
import { bill, guestInRoom, nightsOf } from "@/lib/hotel";
import { giveKey, returnKey } from "@/lib/keys";
import { useDesk } from "@/lib/store";
import type { Stay } from "@/lib/types";
import { useUi } from "@/lib/ui";
import { Button } from "../controls";
import { KeyTag } from "../KeyTag";

type Side = "arriving" | "leaving";

/** Who comes and who goes today, with the one thing to do for each. */
export function DeskList() {
  const { stays, today, ready } = useDesk();
  const [side, setSide] = useState<Side>("arriving");

  // Guests who had gone before this list was opened go last. Someone checked out
  // now keeps their place, so the key has a fixed row to fly from.
  const goneBefore = useMemo(
    () => new Set(useDesk.getState().stays.filter((s) => s.end === today && s.status === "left").map((s) => s.id)),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [today, ready, side],
  );

  const lists = useMemo(() => {
    const arriving = stays
      .filter((s) => s.start === today && (s.status === "booked" || s.status === "in"))
      .sort((a, b) => (a.arrives ?? "").localeCompare(b.arrives ?? ""));
    const leaving = stays
      .filter((s) => s.end === today && s.start < today && (s.status === "in" || s.status === "left"))
      .sort(
        (a, b) => Number(goneBefore.has(a.id)) - Number(goneBefore.has(b.id)) || a.roomId.localeCompare(b.roomId),
      );
    return { arriving, leaving };
  }, [stays, today, goneBefore]);

  const toGo = {
    arriving: lists.arriving.filter((s) => s.status === "booked").length,
    leaving: lists.leaving.filter((s) => s.status === "in").length,
  };
  const shown = lists[side];

  return (
    <section aria-label="Arrivals and departures" className="min-w-0">
      <div role="tablist" aria-label="Arrivals and departures" className="flex border-b border-line">
        {(["arriving", "leaving"] as Side[]).map((tab) => (
          <button
            key={tab}
            type="button"
            role="tab"
            id={`tab-${tab}`}
            aria-selected={side === tab}
            aria-controls="desk-list"
            tabIndex={side === tab ? 0 : -1}
            onClick={() => setSide(tab)}
            onKeyDown={(event) => {
              if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return;
              const other = tab === "arriving" ? "leaving" : "arriving";
              setSide(other);
              document.getElementById(`tab-${other}`)?.focus();
            }}
            className={cx(
              "relative flex h-12 flex-1 items-center gap-2 text-name font-semibold transition-colors focus-visible:-outline-offset-2",
              side === tab ? "text-ink" : "text-mute hover:text-ink",
            )}
          >
            {tab === "arriving" ? "Arriving" : "Leaving"}
            <span className={cx("door text-[1.25rem]", side !== tab && "opacity-80")}>{ready ? toGo[tab] : ""}</span>
            {side === tab && (
              <motion.span
                layoutId="desk-tab"
                className="absolute inset-x-0 -bottom-px h-[3px] bg-primary"
                transition={{ type: "spring", stiffness: 520, damping: 42 }}
              />
            )}
          </button>
        ))}
      </div>

      <div id="desk-list" role="tabpanel" aria-labelledby={`tab-${side}`}>
        {!ready ? (
          <Placeholder />
        ) : shown.length === 0 ? (
          <p className="py-10 text-mute">
            {side === "arriving" ? "Nobody arrives today." : "Nobody leaves today."}
          </p>
        ) : (
          <ul>
            {shown.map((stay) => (
              <Row key={stay.id} stay={stay} side={side} />
            ))}
          </ul>
        )}
      </div>
    </section>
  );
}

function Row({ stay, side }: { stay: Stay; side: Side }) {
  const { rooms, stays, guests, markClean } = useDesk();
  const openPanel = useUi((s) => s.openPanel);
  const flying = useUi((s) => s.airborne.includes(stay.roomId));

  const guest = guests.find((g) => g.id === stay.guestId);
  const room = rooms.find((r) => r.id === stay.roomId);
  if (!guest || !room) return null;

  const occupant = side === "arriving" && stay.status === "booked" ? guestInRoom(stays, room.id) : undefined;
  const occupantName = guests.find((g) => g.id === occupant?.guestId)?.name ?? "";
  const { due } = bill(stay);
  const done = side === "arriving" ? stay.status === "in" : stay.status === "left";
  const hasKey = stay.status === "in" && !flying;

  const detail =
    side === "arriving"
      ? done
        ? `Has the key, ${count(nightsOf(stay), "night")}`
        : occupant
          ? `Waits for ${surname(occupantName)} to leave ${room.id}`
          : !room.clean
            ? `Waits for ${room.id} to be cleaned`
            : `${stay.arrives}, ${count(nightsOf(stay), "night")}, ${party(stay.adults, stay.children)}`
      : done
        ? "Left, key is back"
        : due > 0
          ? `${euro(due)} to pay`
          : "All paid";

  return (
    <li className="flex items-center gap-3.5 border-b border-line-soft py-2.5">
      <div data-slot={stay.id} className="shrink-0">
        <KeyTag
          number={room.id}
          tone={side === "arriving" ? "in" : "leaving"}
          empty={!hasKey}
          size={34}
        />
      </div>
      <button
        type="button"
        onClick={() => openPanel({ type: "stay", id: stay.id })}
        className={cx("group min-w-0 flex-1 rounded text-left", done && "text-mute")}
      >
        <span className="block truncate text-name font-semibold decoration-line decoration-2 underline-offset-[3px] group-hover:underline">
          {guest.name}
        </span>
        <span className="mt-0.5 block truncate text-note text-mute">{detail}</span>
      </button>
      <AnimatePresence mode="popLayout" initial={false}>
        {!done && (
          <motion.div key={occupant ? "wait" : room.clean ? "go" : "clean"} exit={{ opacity: 0, scale: 0.9 }} transition={{ duration: 0.14 }}>
            {side === "leaving" ? (
              <Button size="sm" onClick={() => returnKey(stay)}>
                {due > 0 ? "Take and check out" : "Check out"}
              </Button>
            ) : occupant ? null : room.clean ? (
              <Button size="sm" look="primary" onClick={() => giveKey(stay)}>
                Check in
              </Button>
            ) : (
              <Button size="sm" onClick={() => markClean(room.id)}>
                Mark clean
              </Button>
            )}
          </motion.div>
        )}
      </AnimatePresence>
    </li>
  );
}

function Placeholder() {
  return (
    <ul aria-hidden="true">
      {Array.from({ length: 7 }, (_, i) => (
        <li key={i} className="flex h-[79px] items-center gap-3.5 border-b border-line-soft">
          <span className="h-[58px] w-[34px] rounded bg-line-soft" />
          <span className="space-y-2">
            <span className="block h-4 w-36 rounded bg-line-soft" />
            <span className="block h-3 w-48 rounded bg-line-soft" />
          </span>
        </li>
      ))}
    </ul>
  );
}
