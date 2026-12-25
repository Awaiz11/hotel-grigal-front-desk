"use client";

import { AnimatePresence, motion } from "motion/react";
import { useMemo } from "react";
import { longDate } from "@/lib/dates";
import { countWord, plural } from "@/lib/format";
import { freeRooms } from "@/lib/hotel";
import { useDesk } from "@/lib/store";

/** What a colleague would tell you when you start your shift. */
export function Headline() {
  const { rooms, stays, today, ready } = useDesk();

  const { free, arriving, leaving } = useMemo(
    () => ({
      free: freeRooms(rooms, stays, today).length,
      arriving: stays.filter((s) => s.start === today && s.status === "booked").length,
      leaving: stays.filter((s) => s.end <= today && s.status === "in").length,
    }),
    [rooms, stays, today],
  );

  if (!ready) {
    return (
      <div aria-hidden="true">
        <span className="block h-[clamp(2.25rem,4.6vw,3.75rem)] w-[min(90%,640px)] rounded bg-line-soft" />
        <span className="mt-3 block h-5 w-[min(80%,420px)] rounded bg-line-soft" />
      </div>
    );
  }

  const rest =
    arriving && leaving
      ? `${countWord(arriving, true)} ${plural(arriving, "booking")} still to arrive and ${countWord(leaving)} to leave.`
      : arriving
        ? `${countWord(arriving, true)} ${plural(arriving, "booking")} still to arrive. Everyone due to leave has gone.`
        : leaving
          ? `Everyone has arrived. ${countWord(leaving, true)} still to leave.`
          : "Everyone has arrived, and everyone due to leave has gone.";

  return (
    <div>
      <h1 className="display text-[clamp(2.25rem,4.6vw,3.75rem)] leading-[0.98]">
        {free === 0 ? (
          "The hotel is full tonight."
        ) : (
          <>
            <Rolling value={countWord(free, true)} /> {plural(free, "room is", "rooms are")} free tonight.
          </>
        )}
      </h1>
      <p className="mt-2.5 text-name text-mute">
        {rest} {longDate(today)}.
      </p>
    </div>
  );
}

/** The old word rolls up and out when the count changes. */
function Rolling({ value }: { value: string }) {
  return (
    <span className="relative inline-flex overflow-y-clip">
      <AnimatePresence mode="popLayout" initial={false}>
        <motion.span
          key={value}
          initial={{ y: "95%" }}
          animate={{ y: 0 }}
          exit={{ y: "-95%" }}
          transition={{ type: "spring", stiffness: 300, damping: 30 }}
          className="inline-block"
        >
          {value}
        </motion.span>
      </AnimatePresence>
    </span>
  );
}
