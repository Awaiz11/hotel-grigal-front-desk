"use client";

import { useState } from "react";
import { ROOM_KINDS } from "@/lib/hotel";
import { useDesk } from "@/lib/store";
import type { Floor, Room, RoomKind } from "@/lib/types";
import { useUi } from "@/lib/ui";
import { Button, Field, Input, Segmented, Select, Stepper } from "../controls";
import { PanelBody, PanelFoot, PanelTitle } from "./Panels";

const BLANK: Room = {
  id: "",
  floor: 1,
  kind: "Double",
  beds: "One double",
  sleeps: 2,
  side: "Street",
  rate: 104,
  clean: true,
};

export function RoomForm({ id }: { id?: string }) {
  const { rooms, saveRoom } = useDesk();
  const { replacePanel, backPanel } = useUi();
  const existing = rooms.find((r) => r.id === id);

  const [draft, setDraft] = useState<Room>(existing ?? BLANK);
  const [rate, setRate] = useState(String(draft.rate));
  const [tried, setTried] = useState(false);
  const set = (patch: Partial<Room>) => setDraft({ ...draft, ...patch });

  const number = draft.id.trim();
  const price = Number(rate);
  const errors = {
    number: existing
      ? undefined
      : !/^[1-4]\d\d$/.test(number)
        ? "Use three digits that start with the floor, such as 209."
        : rooms.some((r) => r.id === number)
          ? `Room ${number} already exists.`
          : undefined,
    rate: !(price >= 1 && price <= 5000) ? "Write a price between €1 and €5,000." : undefined,
    beds: draft.beds.trim() ? undefined : "Say which beds are in the room.",
  };
  const shown = tried ? errors : { number: undefined, rate: undefined, beds: undefined };

  return (
    <form
      className="flex min-h-0 flex-1 flex-col"
      noValidate
      onSubmit={(event) => {
        event.preventDefault();
        setTried(true);
        if (errors.number || errors.rate || errors.beds) return;
        const room: Room = {
          ...draft,
          id: number,
          floor: existing ? draft.floor : (Number(number[0]) as Floor),
          beds: draft.beds.trim(),
          rate: Math.round(price),
        };
        saveRoom(room, !existing);
        if (existing) backPanel();
        else replacePanel({ type: "room", id: room.id });
      }}
    >
      <PanelBody>
        <PanelTitle>{existing ? `Edit room ${existing.id}` : "Add a room"}</PanelTitle>
        <div className="mt-7 space-y-5">
          {!existing && (
            <Field label="Room number" hint="The first digit is the floor." error={shown.number}>
              {(ids) => (
                <Input {...ids} inputMode="numeric" maxLength={3} className="max-w-32" value={draft.id} onChange={(e) => set({ id: e.target.value })} autoComplete="off" />
              )}
            </Field>
          )}
          <Field label="Type">
            {(ids) => (
              <Select {...ids} value={draft.kind} onChange={(e) => set({ kind: e.target.value as RoomKind })}>
                {ROOM_KINDS.map((kind) => (
                  <option key={kind}>{kind}</option>
                ))}
              </Select>
            )}
          </Field>
          <div>
            <span className="mb-1.5 block text-note font-semibold">Side</span>
            <Segmented
              label="Side"
              value={draft.side}
              options={[
                { value: "Sea", label: "Sea side" },
                { value: "Street", label: "Street side" },
              ]}
              onChange={(side) => set({ side })}
            />
          </div>
          <Field label="Beds" error={shown.beds}>
            {(ids) => <Input {...ids} value={draft.beds} onChange={(e) => set({ beds: e.target.value })} autoComplete="off" />}
          </Field>
          <div className="flex gap-6">
            <Stepper label="Sleeps" value={draft.sleeps} min={1} max={6} onChange={(sleeps) => set({ sleeps })} />
            <Field label="Rate for one night" error={shown.rate} className="flex-1">
              {(ids) => (
                <div className="relative">
                  <span className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-mute">€</span>
                  <Input {...ids} inputMode="numeric" className="pl-7" value={rate} onChange={(e) => setRate(e.target.value.replace(/[^\d]/g, ""))} />
                </div>
              )}
            </Field>
          </div>
        </div>
      </PanelBody>
      <PanelFoot>
        <Button type="submit" look="primary">
          {existing ? "Save changes" : "Add room"}
        </Button>
        <Button look="quiet" onClick={backPanel}>
          Cancel
        </Button>
      </PanelFoot>
    </form>
  );
}
