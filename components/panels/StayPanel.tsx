"use client";

import { AnimatePresence, motion } from "motion/react";
import { useState } from "react";
import { euro, party } from "@/lib/format";
import { bill, findClash, guestInRoom, stayLabel, stayTone } from "@/lib/hotel";
import { giveKey, returnKey } from "@/lib/keys";
import { useDesk } from "@/lib/store";
import type { Day, Room, Stay } from "@/lib/types";
import { useUi } from "@/lib/ui";
import { relativeDay, weekdayDate } from "@/lib/dates";
import { Button, IconButton, Textarea } from "../controls";
import { BackIcon, ForwardIcon } from "../icons";
import { KeyTag, ToneMark } from "../KeyTag";
import { Fact, Facts, LinkButton, PanelBody, PanelFoot, PanelTitle, Section } from "./Panels";
import { RoomPicker } from "./RoomPicker";
import { StayRibbon } from "./StayRibbon";

export function StayPanel({ id }: { id: string }) {
  const { stays, guests, rooms, today, setStayNote, takePayment } = useDesk();
  const openPanel = useUi((s) => s.openPanel);
  const [changing, setChanging] = useState(false);

  const stay = stays.find((s) => s.id === id);
  const guest = guests.find((g) => g.id === stay?.guestId);
  const room = rooms.find((r) => r.id === stay?.roomId);
  if (!stay || !guest || !room) return <Gone />;

  const { total, due } = bill(stay);
  const canChange = stay.status === "in" || stay.status === "booked" || stay.status === "hold";

  return (
    <>
      <PanelBody>
        <div className="flex items-center gap-4">
          <KeyTag number={room.id} tone={stayTone(stay, today)} size={48} />
          <div className="min-w-0">
            <PanelTitle>{guest.name}</PanelTitle>
            <p className="mt-1.5 flex items-center gap-2 text-mute">
              <ToneMark tone={stayTone(stay, today)} />
              {stayLabel(stay, today)}
            </p>
          </div>
        </div>

        <StayRibbon stay={stay} today={today} />

        <div className="mt-6">
          <Facts>
            <Fact term="Room">
              <LinkButton onClick={() => openPanel({ type: "room", id: room.id })}>
                {room.id}, {room.kind.toLowerCase()}
              </LinkButton>
            </Fact>
            <Fact term="Party">{party(stay.adults, stay.children)}</Fact>
            <Fact term="Guest">
              <LinkButton onClick={() => openPanel({ type: "guest", id: guest.id })}>Open {guest.name.split(" ")[0]}’s card</LinkButton>
            </Fact>
            {stay.arrives && stay.status !== "left" && <Fact term="Expected">{relativeDay(stay.start, today)} at {stay.arrives}</Fact>}
            <Fact term="Booked by">{stay.source === "Walk-in" ? "Walk-in at the desk" : stay.source}</Fact>
          </Facts>
        </div>

        {canChange && (
          <Section
            title="Room and dates"
            aside={
              <Button size="sm" onClick={() => setChanging(!changing)} aria-expanded={changing}>
                {changing ? "Done" : "Change"}
              </Button>
            }
          >
            <AnimatePresence initial={false}>
              {changing && (
                <motion.div
                  initial={{ height: 0, opacity: 0 }}
                  animate={{ height: "auto", opacity: 1 }}
                  exit={{ height: 0, opacity: 0 }}
                  transition={{ duration: 0.22, ease: [0.3, 0.8, 0.3, 1] }}
                  className="overflow-hidden"
                >
                  <ChangeStay stay={stay} />
                </motion.div>
              )}
            </AnimatePresence>
            {!changing && (
              <p className="text-mute">
                {stay.status === "in"
                  ? "Move to another room, or stay longer or shorter."
                  : "Pick other dates or another free room."}
              </p>
            )}
          </Section>
        )}

        <Section
          title="Bill"
          aside={
            due > 0 && stay.status === "in" ? (
              <Button size="sm" onClick={() => takePayment(stay.id)}>
                Take {euro(due)}
              </Button>
            ) : undefined
          }
        >
          <Bill stay={stay} total={total} due={due} />
        </Section>

        <Section title="Note">
          <Textarea
            key={stay.id}
            aria-label="Note for this stay"
            defaultValue={stay.note}
            placeholder="Anything the next shift should know"
            onBlur={(event) => setStayNote(stay.id, event.target.value.trim())}
          />
        </Section>
      </PanelBody>
      <Actions stay={stay} room={room} due={due} />
    </>
  );
}

function Bill({ stay, total, due }: { stay: Stay; total: number; due: number }) {
  const nights = stay.end - stay.start;
  const row = "flex justify-between gap-4 py-1.5 tabular-nums";
  return (
    <div>
      <p className={row}>
        <span>
          {nights} × {euro(stay.rate)} a night
        </span>
        <span>{euro(stay.rate * nights)}</span>
      </p>
      {stay.extras.map((extra) => (
        <p key={extra.label} className={row}>
          <span>{extra.label}</span>
          <span>{euro(extra.amount)}</span>
        </p>
      ))}
      <p className={`${row} mt-1 border-t border-line-soft font-semibold`}>
        <span>Total</span>
        <span>{euro(total)}</span>
      </p>
      <p className={`${row} text-mute`}>
        <span>Paid</span>
        <span>{euro(stay.paid)}</span>
      </p>
      {due > 0 && (
        <p className={`${row} font-semibold`}>
          <span>Still to pay</span>
          <span>{euro(due)}</span>
        </p>
      )}
    </div>
  );
}

/** Buttons for the same change a drag on the calendar makes. */
function ChangeStay({ stay }: { stay: Stay }) {
  const { rooms, stays, today, moveStay } = useDesk();
  const inside = stay.status === "in";
  const fits = (start: Day, end: Day, roomId = stay.roomId) => !findClash(rooms, stays, { roomId, start, end }, stay.id);

  const nudge = (label: string, day: Day, earlier: [Day, Day] | null, later: [Day, Day] | null) => (
    <div className="flex items-center justify-between gap-3">
      <span className="text-mute">{label}</span>
      <div className="flex items-center rounded-md border border-line bg-raise">
        <IconButton
          label={`${label} one day earlier`}
          disabled={!earlier || !fits(...earlier)}
          className="rounded-r-none disabled:opacity-30"
          onClick={() => earlier && moveStay(stay.id, { roomId: stay.roomId, start: earlier[0], end: earlier[1] })}
        >
          <BackIcon className="size-4" />
        </IconButton>
        <span className="w-28 text-center font-semibold tabular-nums">{weekdayDate(day)}</span>
        <IconButton
          label={`${label} one day later`}
          disabled={!later || !fits(...later)}
          className="rounded-l-none disabled:opacity-30"
          onClick={() => later && moveStay(stay.id, { roomId: stay.roomId, start: later[0], end: later[1] })}
        >
          <ForwardIcon className="size-4" />
        </IconButton>
      </div>
    </div>
  );

  const { start, end } = stay;
  const next = findClash(rooms, stays, { roomId: stay.roomId, start: end, end: end + 1 }, stay.id);
  return (
    <div className="space-y-2.5 pb-1">
      {!inside &&
        nudge("Arrives", start, start > today ? [start - 1, end] : null, end - start > 1 ? [start + 1, end] : null)}
      {nudge(
        "Leaves",
        end,
        end - start > 1 && end - 1 >= today ? [start, end - 1] : null,
        [start, end + 1],
      )}
      {next && (
        <p className="text-right text-note text-mute">
          {next.by === "closed" ? `${stay.roomId} is closed after that` : `${stay.roomId} is taken from ${weekdayDate(end)}`}
        </p>
      )}
      <p className="pt-3 text-mute">Rooms free for these dates</p>
      <RoomPicker
        start={inside ? Math.max(start, today) : start}
        end={end}
        people={stay.adults + stay.children}
        value={stay.roomId}
        ignoreStay={stay.id}
        onPick={(roomId) => moveStay(stay.id, { roomId, start, end })}
      />
    </div>
  );
}

function Actions({ stay, room, due }: { stay: Stay; room: Room; due: number }) {
  const { stays, guests, today, cancelStay, confirmHold, markClean } = useDesk();
  const closePanels = useUi((s) => s.closePanels);

  /** Let the panel leave first, so the key can be seen flying. */
  const closeThen = (action: () => void) => {
    closePanels();
    setTimeout(action, 260);
  };

  if (stay.status === "in") {
    const leaving = stay.end <= today;
    return (
      <PanelFoot>
        <Button look={leaving ? "primary" : "plain"} onClick={() => closeThen(() => returnKey(stay))}>
          {due > 0 ? `Take ${euro(due)} and check out` : leaving ? "Check out" : "Check out early"}
        </Button>
      </PanelFoot>
    );
  }

  if (stay.status === "booked" || stay.status === "hold") {
    const occupant = guestInRoom(stays, room.id);
    const occupantName = guests.find((g) => g.id === occupant?.guestId)?.name;
    const arrivesToday = stay.start <= today;
    return (
      <PanelFoot>
        {stay.status === "hold" ? (
          <Button look="primary" onClick={() => confirmHold(stay.id)}>
            Take {euro(stay.rate)} and confirm
          </Button>
        ) : arrivesToday && occupant ? (
          <p className="mr-auto max-w-[24ch] leading-snug text-mute">{occupantName} is still in {room.id}.</p>
        ) : arrivesToday && !room.clean ? (
          <Button look="primary" onClick={() => markClean(room.id)}>
            Mark {room.id} clean
          </Button>
        ) : arrivesToday && !room.closed ? (
          <Button look="primary" onClick={() => closeThen(() => giveKey(stay))}>
            Check in
          </Button>
        ) : null}
        <Button look="alert" className="ml-auto" onClick={() => { cancelStay(stay.id); closePanels(); }}>
          Cancel booking
        </Button>
      </PanelFoot>
    );
  }
  return null;
}

export function Gone() {
  return (
    <PanelBody>
      <PanelTitle>Not here any more</PanelTitle>
      <p className="mt-3 text-mute">This was removed, or the last change was undone. Close the panel to go back.</p>
    </PanelBody>
  );
}
