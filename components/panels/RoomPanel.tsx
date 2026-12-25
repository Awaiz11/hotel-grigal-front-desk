"use client";

import { useState } from "react";
import { relativeDay, tightRange, weekdayDate } from "@/lib/dates";
import { count, euro } from "@/lib/format";
import { arrivalFor, guestInRoom, isActive, nightsOf, roomState, STATE_LABEL, stayTone } from "@/lib/hotel";
import { useDesk } from "@/lib/store";
import { useUi } from "@/lib/ui";
import { Button, Field, Input, Stepper } from "../controls";
import { KeyTag, ToneMark } from "../KeyTag";
import { Fact, Facts, PanelBody, PanelFoot, PanelTitle, Section } from "./Panels";
import { Gone } from "./StayPanel";

const FLOOR_NAMES = ["", "First floor", "Second floor", "Third floor", "Top floor"];

export function RoomPanel({ id }: { id: string }) {
  const { rooms, stays, guests, today, markClean, markDirty, closeRoom, reopenRoom } = useDesk();
  const { openPanel } = useUi();
  const [closing, setClosing] = useState(false);

  const room = rooms.find((r) => r.id === id);
  if (!room) return <Gone />;

  const state = roomState(room, stays, today);
  const inside = guestInRoom(stays, id);
  const arriving = arrivalFor(stays, id, today);
  const nameOf = (guestId: string) => guests.find((g) => g.id === guestId)?.name ?? "Guest";
  const coming = stays
    .filter((s) => s.roomId === id && isActive(s) && s.status !== "left")
    .sort((a, b) => a.start - b.start)
    .slice(0, 5);
  const nextStart = coming.find((s) => s.start > today)?.start;

  const summary =
    state === "in"
      ? `${nameOf(inside!.guestId)} has the key until ${weekdayDate(inside!.end)}.`
      : state === "leaving"
        ? `${nameOf(inside!.guestId)} leaves today${arriving ? `, and ${nameOf(arriving.guestId)} arrives at ${arriving.arrives}` : ""}.`
        : state === "arriving"
          ? `${nameOf(arriving!.guestId)} arrives at ${arriving!.arrives}. The room is ready.`
          : state === "dirty"
            ? `The last guest has left${arriving ? `, and ${nameOf(arriving.guestId)} arrives at ${arriving.arrives}` : ""}.`
            : state === "closed"
              ? `${room.closed!.reason}. Closed until ${weekdayDate(room.closed!.until)}.`
              : nextStart
                ? `Free until ${relativeDay(nextStart, today)}.`
                : "Nothing booked yet.";

  return (
    <>
      <PanelBody>
        <div className="flex items-center gap-4">
          <KeyTag number={room.id} tone={state} size={48} />
          <div>
            <PanelTitle>Room {room.id}</PanelTitle>
            <p className="mt-1.5 flex items-center gap-2 text-mute">
              <ToneMark tone={state} />
              {STATE_LABEL[state]}
            </p>
          </div>
        </div>

        <p className="mt-6 text-name leading-snug">{summary}</p>

        <div className="mt-6">
          <Facts>
            <Fact term="Type">{room.kind}</Fact>
            <Fact term="Where">{FLOOR_NAMES[room.floor]}, {room.side.toLowerCase()} side</Fact>
            <Fact term="Beds">{room.beds}</Fact>
            <Fact term="Sleeps">{room.sleeps}</Fact>
            <Fact term="Rate">{euro(room.rate)} a night</Fact>
          </Facts>
        </div>

        <Section title="Bookings">
          {coming.length === 0 ? (
            <p className="text-mute">No bookings yet.</p>
          ) : (
            <ul className="-mx-2">
              {coming.map((stay) => (
                <li key={stay.id}>
                  <button
                    type="button"
                    onClick={() => openPanel({ type: "stay", id: stay.id })}
                    className="flex min-h-11 w-full items-center gap-3 rounded-md px-2 py-2 text-left hover:bg-hover"
                  >
                    <ToneMark tone={stayTone(stay, today)} />
                    <span className="min-w-0 flex-1 truncate font-semibold">{nameOf(stay.guestId)}</span>
                    <span className="shrink-0 text-note text-mute tabular-nums">
                      {tightRange(stay.start, stay.end)}, {count(nightsOf(stay), "night")}
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </Section>

        <Section title="Look after the room">
          <div className="flex flex-wrap gap-2">
            {room.clean ? (
              <Button size="sm" onClick={() => markDirty(id)}>
                Ask for cleaning
              </Button>
            ) : (
              <Button size="sm" onClick={() => markClean(id)}>
                Mark {id} clean
              </Button>
            )}
            {room.closed ? (
              <Button size="sm" onClick={() => reopenRoom(id)}>
                Open the room again
              </Button>
            ) : (
              !inside && (
                <Button size="sm" aria-expanded={closing} onClick={() => setClosing(!closing)}>
                  Close for repair
                </Button>
              )
            )}
            <Button size="sm" onClick={() => openPanel({ type: "room-form", id })}>
              Edit details
            </Button>
          </div>
          {closing && !room.closed && (
            <CloseRoom
              onClose={(reason, nights) => {
                if (closeRoom(id, reason, today + nights)) setClosing(false);
              }}
            />
          )}
        </Section>
      </PanelBody>
      <PanelFoot>
        {inside ? (
          <Button look="primary" onClick={() => openPanel({ type: "stay", id: inside.id })}>
            Open {nameOf(inside.guestId).split(" ")[0]}’s booking
          </Button>
        ) : arriving ? (
          <Button look="primary" onClick={() => openPanel({ type: "stay", id: arriving.id })}>
            Open {nameOf(arriving.guestId).split(" ")[0]}’s booking
          </Button>
        ) : (
          <Button look="primary" onClick={() => openPanel({ type: "new-stay", roomId: id })}>
            Book room {id}
          </Button>
        )}
      </PanelFoot>
    </>
  );
}

function CloseRoom({ onClose }: { onClose: (reason: string, nights: number) => void }) {
  const [reason, setReason] = useState("");
  const [nights, setNights] = useState(2);
  const [missing, setMissing] = useState(false);
  return (
    <form
      className="mt-4 space-y-4 rounded-md border border-line bg-raise p-4"
      onSubmit={(event) => {
        event.preventDefault();
        if (!reason.trim()) return setMissing(true);
        onClose(reason.trim(), nights);
      }}
    >
      <Field label="What needs fixing" error={missing && !reason.trim() ? "Say what is wrong, so the next shift knows." : undefined}>
        {(ids) => (
          <Input {...ids} value={reason} onChange={(e) => setReason(e.target.value)} placeholder="New shower tray" maxLength={60} />
        )}
      </Field>
      <div className="flex items-end justify-between gap-3">
        <Stepper label="Nights" value={nights} min={1} max={30} onChange={setNights} />
        <Button type="submit" look="primary">
          Close the room
        </Button>
      </div>
    </form>
  );
}
