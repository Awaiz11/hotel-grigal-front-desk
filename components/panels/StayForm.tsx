"use client";

import { useId, useMemo, useRef, useState } from "react";
import { dateRange } from "@/lib/dates";
import { count, cx, euro, searchable } from "@/lib/format";
import { findClash } from "@/lib/hotel";
import { useDesk } from "@/lib/store";
import type { Day, Guest, Source } from "@/lib/types";
import { useUi } from "@/lib/ui";
import { Button, Field, Input, Select, Stepper } from "../controls";
import { CloseIcon } from "../icons";
import { MonthPicker } from "../MonthPicker";
import { PanelBody, PanelFoot, PanelTitle, Section } from "./Panels";
import { RoomPicker } from "./RoomPicker";

const SOURCES: Source[] = ["Phone", "Walk-in", "Email", "Website", "Agency"];

export function StayForm(props: { roomId?: string; start?: Day; end?: Day; guestId?: string }) {
  const { rooms, stays, guests, today, addStay, saveGuest } = useDesk();
  const { replacePanel, closePanels } = useUi();

  const firstDay = props.start ?? today;
  const [start, setStart] = useState<Day>(firstDay);
  const [end, setEnd] = useState<Day | null>(props.end ?? firstDay + 2);
  const [adults, setAdults] = useState(() => (rooms.find((r) => r.id === props.roomId)?.sleeps === 1 ? 1 : 2));
  const [children, setChildren] = useState(0);
  const [roomId, setRoomId] = useState(props.roomId);
  const [guestId, setGuestId] = useState(props.guestId);
  const [name, setName] = useState("");
  /** The name belongs to someone who has not stayed before. */
  const [isNew, setIsNew] = useState(false);
  const [phone, setPhone] = useState("");
  const [source, setSource] = useState<Source>("Phone");
  const [tried, setTried] = useState(false);

  const people = adults + children;
  const guest = guests.find((g) => g.id === guestId);
  const room = rooms.find((r) => r.id === roomId);
  const clash = room && end !== null ? findClash(rooms, stays, { roomId: room.id, start, end }) : null;
  const roomFits = room && room.sleeps >= people && !clash;
  const nights = end === null ? 0 : end - start;

  const errors = {
    guest: !guest && name.trim().length < 2 ? "Choose a guest, or write a new name." : undefined,
    dates: end === null ? "Choose the day they leave." : undefined,
    room: !room
      ? "Choose a room."
      : clash
        ? `Room ${room.id} is taken from ${dateRange(clash.from, clash.until)}. Choose another key or other dates.`
        : !roomFits
          ? `Room ${room.id} sleeps ${room.sleeps}. Choose a bigger one.`
          : undefined,
  };

  const save = (hold: boolean) => {
    setTried(true);
    if (errors.guest || errors.dates || errors.room || !room || end === null) return;
    const who =
      guest?.id ??
      saveGuest({ name: name.trim(), phone: phone.trim(), country: "", email: "", note: "" }, true);
    const id = addStay({
      guestId: who,
      roomId: room.id,
      start,
      end,
      status: hold ? "hold" : "booked",
      adults,
      children,
      source,
      rate: room.rate,
      extras: [],
      paid: hold ? 0 : room.rate,
      arrives: "15:00",
    });
    replacePanel({ type: "stay", id });
  };

  return (
    <form
      className="flex min-h-0 flex-1 flex-col"
      noValidate
      onSubmit={(event) => {
        event.preventDefault();
        save(false);
      }}
    >
      <PanelBody>
        <PanelTitle>New booking</PanelTitle>

        <div className="mt-6">
          <GuestField
            chosen={guest ? { name: guest.name, detail: guest.country } : isNew ? { name: name.trim(), detail: "New guest" } : null}
            name={name}
            error={tried ? errors.guest : undefined}
            onName={setName}
            onPick={(picked) => setGuestId(picked.id)}
            onAdd={() => setIsNew(true)}
            onClear={() => {
              setGuestId(undefined);
              setIsNew(false);
            }}
          />
          {isNew && (
            <Field label="Phone" hint="You can add the rest to their card later." className="mt-4">
              {(ids) => <Input {...ids} type="tel" value={phone} onChange={(e) => setPhone(e.target.value)} autoComplete="off" />}
            </Field>
          )}
        </div>

        <Section title="Dates" aside={<span className="text-note text-mute">{end === null ? "Now the day they leave" : `${count(nights, "night")}, ${dateRange(start, end)}`}</span>}>
          <MonthPicker
            start={start}
            end={end}
            min={today}
            onChange={(from, to) => {
              setStart(from);
              setEnd(to);
            }}
          />
          {tried && errors.dates && <p className="mt-2 text-note text-alert">{errors.dates}</p>}
        </Section>

        <div className="mt-6 flex flex-wrap gap-6">
          <Stepper label="Adults" value={adults} min={1} max={4} onChange={setAdults} />
          <Stepper label="Children" value={children} min={0} max={3} onChange={setChildren} />
          <Field label="Booked by" className="min-w-32 flex-1">
            {(ids) => (
              <Select {...ids} value={source} onChange={(e) => setSource(e.target.value as Source)}>
                {SOURCES.map((s) => (
                  <option key={s}>{s}</option>
                ))}
              </Select>
            )}
          </Field>
        </div>

        <Section title="Pick a key">
          {end === null ? (
            <p className="text-mute">Choose both dates to see which rooms are free.</p>
          ) : (
            <RoomPicker
              start={start}
              end={end}
              people={people}
              value={roomFits ? room.id : undefined}
              onPick={setRoomId}
            />
          )}
          {(tried || (room && clash)) && errors.room && end !== null && (
            <p className="mt-3 text-note text-alert">{errors.room}</p>
          )}
        </Section>
      </PanelBody>
      <PanelFoot>
        <Button type="submit" look="primary">
          {roomFits && nights > 0 ? `Book ${room.id} for ${euro(room.rate * nights)}` : "Book room"}
        </Button>
        <Button onClick={() => save(true)}>Hold it</Button>
        <Button look="quiet" className="ml-auto" onClick={closePanels}>
          Cancel
        </Button>
      </PanelFoot>
    </form>
  );
}

/** Type a name to find someone who has stayed before, or add them as new. */
function GuestField({
  chosen,
  name,
  error,
  onName,
  onPick,
  onAdd,
  onClear,
}: {
  chosen: { name: string; detail: string } | null;
  name: string;
  error?: string;
  onName: (name: string) => void;
  onPick: (guest: Guest) => void;
  onAdd: () => void;
  onClear: () => void;
}) {
  const guests = useDesk((s) => s.guests);
  const listId = useId();
  const clear = useRef<HTMLButtonElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const typed = name.trim();

  const options = useMemo(() => {
    const words = searchable(typed).split(/\s+/).filter(Boolean);
    if (words.length === 0) return [];
    const found: (Guest | null)[] = guests
      .filter((g) => words.every((w) => searchable(`${g.name} ${g.country}`).includes(w)))
      .slice(0, 5);
    return typed.length > 1 ? [...found, null] : found;
  }, [guests, typed]);

  const take = (option: Guest | null) => {
    if (option) onPick(option);
    else onAdd();
    setOpen(false);
    requestAnimationFrame(() => clear.current?.focus());
  };

  if (chosen) {
    return (
      <div>
        <span className="mb-1.5 block text-note font-semibold">Guest</span>
        <div className="flex min-h-12 items-center rounded-md border border-line bg-raise pr-1 pl-3">
          <span className="font-semibold">{chosen.name}</span>
          <span className="ml-2 text-mute">{chosen.detail}</span>
          <button
            ref={clear}
            type="button"
            aria-label="Choose someone else"
            className="ml-auto grid size-10 place-items-center rounded hover:bg-hover"
            onClick={() => {
              onClear();
              requestAnimationFrame(() => input.current?.focus());
            }}
          >
            <CloseIcon className="size-4" />
          </button>
        </div>
      </div>
    );
  }

  const listOpen = open && options.length > 0;
  return (
    <Field label="Guest" error={error}>
      {(ids) => (
        <div className="relative">
          <Input
            {...ids}
            ref={input}
            role="combobox"
            aria-expanded={listOpen}
            aria-controls={listId}
            aria-autocomplete="list"
            aria-activedescendant={listOpen ? `${listId}-${active}` : undefined}
            value={name}
            placeholder="Name"
            autoComplete="off"
            onFocus={() => setOpen(true)}
            onBlur={() => setTimeout(() => setOpen(false), 120)}
            onChange={(event) => {
              onName(event.target.value);
              setOpen(true);
              setActive(0);
            }}
            onKeyDown={(event) => {
              if (!listOpen) return;
              if (event.key === "ArrowDown") {
                event.preventDefault();
                setActive((i) => Math.min(i + 1, options.length - 1));
              }
              if (event.key === "ArrowUp") {
                event.preventDefault();
                setActive((i) => Math.max(i - 1, 0));
              }
              if (event.key === "Enter") {
                event.preventDefault();
                take(options[active]);
              }
              if (event.key === "Escape") {
                event.stopPropagation();
                setOpen(false);
              }
            }}
          />
          {listOpen && (
            <ul
              id={listId}
              role="listbox"
              aria-label="Guests"
              className="absolute inset-x-0 top-full z-10 mt-1 overflow-hidden rounded-md border border-line bg-raise p-1 shadow-[var(--lift)]"
            >
              {options.map((option, i) => (
                <li
                  key={option?.id ?? "new"}
                  id={`${listId}-${i}`}
                  role="option"
                  aria-selected={i === active}
                  onPointerDown={(event) => {
                    event.preventDefault();
                    take(option);
                  }}
                  onPointerMove={() => setActive(i)}
                  className={cx("flex h-11 cursor-pointer items-center justify-between gap-3 rounded px-3 md:h-10", i === active && "bg-hover")}
                >
                  <span className="truncate font-semibold">{option ? option.name : `Add “${typed}”`}</span>
                  <span className="shrink-0 text-note text-mute">{option ? option.country : "New guest"}</span>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </Field>
  );
}
