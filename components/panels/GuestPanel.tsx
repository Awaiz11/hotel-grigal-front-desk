"use client";

import { useMemo } from "react";
import { tightRange } from "@/lib/dates";
import { count, euro } from "@/lib/format";
import { bill, nightsOf, stayLabel, stayTone, summariseGuests } from "@/lib/hotel";
import { useDesk } from "@/lib/store";
import { useUi } from "@/lib/ui";
import { Button, Textarea } from "../controls";
import { KeyTag } from "../KeyTag";
import { Fact, Facts, PanelBody, PanelFoot, PanelTitle, Section } from "./Panels";
import { Gone } from "./StayPanel";

export function GuestPanel({ id }: { id: string }) {
  const { guests, stays, today, saveGuest } = useDesk();
  const openPanel = useUi((s) => s.openPanel);

  const summary = useMemo(() => {
    const guest = guests.find((g) => g.id === id);
    return guest ? summariseGuests([guest], stays)[0] : null;
  }, [guests, stays, id]);
  if (!summary) return <Gone />;

  const { guest, inHouse, next, nights, spent } = summary;
  const newestFirst = [...summary.stays].reverse();

  return (
    <>
      <PanelBody>
        <PanelTitle>{guest.name}</PanelTitle>
        <p className="mt-2 text-mute">
          {nights > 0
            ? `${count(nights, "night")} with us, ${euro(spent)} paid.`
            : next
              ? "First stay coming up."
              : "No stays yet."}
        </p>

        <div className="mt-6">
          <Facts>
            <Fact term="From">{guest.country || "Not given"}</Fact>
            <Fact term="Phone">
              {guest.phone ? <a className="rounded underline decoration-line underline-offset-[3px]" href={`tel:${guest.phone.replace(/\s/g, "")}`}>{guest.phone}</a> : "Not given"}
            </Fact>
            <Fact term="Email">
              {guest.email ? <a className="rounded underline decoration-line underline-offset-[3px]" href={`mailto:${guest.email}`}>{guest.email}</a> : "Not given"}
            </Fact>
          </Facts>
        </div>

        <Section title="Good to know">
          <Textarea
            key={guest.id}
            aria-label={`Good to know about ${guest.name}`}
            defaultValue={guest.note}
            placeholder="Pillows, breakfast, a favourite room"
            onBlur={(event) => {
              const note = event.target.value.trim();
              if (note !== guest.note) saveGuest({ ...guest, note }, true);
            }}
          />
        </Section>

        <Section title="Stays">
          {newestFirst.length === 0 ? (
            <p className="text-mute">Nothing booked yet.</p>
          ) : (
            <ul className="-mx-2">
              {newestFirst.map((stay) => (
                <li key={stay.id}>
                  <button
                    type="button"
                    onClick={() => openPanel({ type: "stay", id: stay.id })}
                    className="flex w-full items-center gap-3.5 rounded-md px-2 py-2 text-left hover:bg-hover"
                  >
                    <KeyTag number={stay.roomId} tone={stayTone(stay, today)} size={28} />
                    <span className="min-w-0 flex-1">
                      <span className="block font-semibold tabular-nums">{tightRange(stay.start, stay.end)}</span>
                      <span className="block text-note text-mute">
                        {stayLabel(stay, today)}, {count(nightsOf(stay), "night")}
                      </span>
                    </span>
                    <span className="tabular-nums">{euro(bill(stay).total)}</span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </Section>
      </PanelBody>
      <PanelFoot>
        <Button look="primary" onClick={() => openPanel({ type: "new-stay", guestId: guest.id })}>
          Book a stay
        </Button>
        {inHouse && (
          <Button onClick={() => openPanel({ type: "stay", id: inHouse.id })}>Open booking</Button>
        )}
        <Button look="quiet" className="ml-auto" onClick={() => openPanel({ type: "guest-form", id: guest.id })}>
          Edit
        </Button>
      </PanelFoot>
    </>
  );
}
