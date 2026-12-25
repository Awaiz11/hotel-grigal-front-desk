"use client";

import { useMemo } from "react";
import { arrivalFor, guestInRoom } from "@/lib/hotel";
import { useDesk } from "@/lib/store";
import type { Room } from "@/lib/types";
import { useUi } from "@/lib/ui";
import { Button } from "../controls";
import { KeyTag } from "../KeyTag";

interface Job {
  room: Room;
  empty: boolean;
  now: string;
  /** When someone needs the room, or nothing if it can wait. */
  by?: string;
  who?: string;
}

/** Today's cleaning in the order it is needed: the next arrival first. */
export function CleaningRound() {
  const { rooms, stays, guests, today, markClean } = useDesk();
  const openPanel = useUi((s) => s.openPanel);

  const jobs = useMemo(() => {
    const nameOf = (id?: string) => guests.find((g) => g.id === id)?.name;
    return rooms
      .flatMap((room): Job[] => {
        const inside = guestInRoom(stays, room.id);
        const leaving = inside && inside.end <= today;
        if (room.clean && !leaving) return [];
        if (inside && !leaving) return [];
        const next = arrivalFor(stays, room.id, today);
        return [
          {
            room,
            empty: !inside,
            now: inside ? `${nameOf(inside.guestId)} is still in` : "Empty now",
            by: next?.arrives,
            who: nameOf(next?.guestId),
          },
        ];
      })
      .sort(
        (a, b) =>
          Number(!a.by) - Number(!b.by) ||
          (a.by ?? "").localeCompare(b.by ?? "") ||
          Number(b.empty) - Number(a.empty) ||
          a.room.id.localeCompare(b.room.id),
      );
  }, [rooms, stays, guests, today]);

  return (
    <section aria-labelledby="round-title">
      <h2 id="round-title" className="display text-head">
        Cleaning round
      </h2>
      <p className="mt-1.5 text-mute">
        {jobs.length ? "The rooms someone is waiting for come first." : "Nothing left to clean today."}
      </p>
      {jobs.length > 0 && (
        <ol className="mt-4 grid gap-x-10 border-t border-line md:grid-cols-2">
          {jobs.map((job) => (
            <li key={job.room.id} className="flex min-h-[72px] items-center gap-4 border-b border-line-soft py-2">
              <button
                type="button"
                className="shrink-0 rounded"
                aria-label={`Open room ${job.room.id}`}
                onClick={() => openPanel({ type: "room", id: job.room.id })}
              >
                <KeyTag number={job.room.id} tone={job.empty ? "dirty" : "leaving"} size={30} />
              </button>
              <div className="min-w-0 flex-1 leading-snug">
                <p className="truncate font-semibold">{job.by ? `Ready by ${job.by} for ${job.who}` : "No hurry"}</p>
                <p className="truncate text-note text-mute">{job.now}</p>
              </div>
              {job.empty && (
                <Button size="sm" onClick={() => markClean(job.room.id)}>
                  Mark clean
                </Button>
              )}
            </li>
          ))}
        </ol>
      )}
    </section>
  );
}
