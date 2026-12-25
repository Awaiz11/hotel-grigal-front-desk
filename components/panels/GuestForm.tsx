"use client";

import { useState } from "react";
import { useDesk } from "@/lib/store";
import { useUi } from "@/lib/ui";
import { Button, Field, Input, Textarea } from "../controls";
import { PanelBody, PanelFoot, PanelTitle } from "./Panels";

export const looksLikeEmail = (text: string) => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(text);

export function GuestForm({ id }: { id?: string }) {
  const { guests, saveGuest } = useDesk();
  const { replacePanel, backPanel } = useUi();
  const existing = guests.find((g) => g.id === id);

  const [draft, setDraft] = useState(
    existing ?? { name: "", country: "", phone: "", email: "", note: "" },
  );
  const [tried, setTried] = useState(false);
  const set = (patch: Partial<typeof draft>) => setDraft({ ...draft, ...patch });

  const errors = {
    name: draft.name.trim().length < 2 ? "Write the guest’s name." : undefined,
    email:
      draft.email.trim() && !looksLikeEmail(draft.email.trim())
        ? "This email is missing a part. It should look like name@example.com."
        : undefined,
  };
  const shown = tried ? errors : { name: undefined, email: undefined };
  const countries = [...new Set(guests.map((g) => g.country))].filter(Boolean).sort();

  return (
    <form
      className="flex min-h-0 flex-1 flex-col"
      noValidate
      onSubmit={(event) => {
        event.preventDefault();
        setTried(true);
        if (errors.name || errors.email) return;
        const saved = saveGuest({
          ...draft,
          id: existing?.id,
          name: draft.name.trim(),
          email: draft.email.trim(),
        });
        if (existing) backPanel();
        else replacePanel({ type: "guest", id: saved });
      }}
    >
      <PanelBody>
        <PanelTitle>{existing ? `Edit ${existing.name}` : "Add a guest"}</PanelTitle>
        <div className="mt-7 space-y-5">
          <Field label="Full name" error={shown.name}>
            {(ids) => <Input {...ids} value={draft.name} onChange={(e) => set({ name: e.target.value })} autoComplete="off" />}
          </Field>
          <Field label="Country">
            {(ids) => (
              <>
                <Input {...ids} list="countries" value={draft.country} onChange={(e) => set({ country: e.target.value })} autoComplete="off" />
                <datalist id="countries">
                  {countries.map((country) => (
                    <option key={country} value={country} />
                  ))}
                </datalist>
              </>
            )}
          </Field>
          <Field label="Phone">
            {(ids) => <Input {...ids} type="tel" value={draft.phone} onChange={(e) => set({ phone: e.target.value })} autoComplete="off" />}
          </Field>
          <Field label="Email" error={shown.email}>
            {(ids) => <Input {...ids} type="email" value={draft.email} onChange={(e) => set({ email: e.target.value })} autoComplete="off" />}
          </Field>
          <Field label="Good to know" hint="Pillows, breakfast, a favourite room.">
            {(ids) => <Textarea {...ids} value={draft.note} onChange={(e) => set({ note: e.target.value })} />}
          </Field>
        </div>
      </PanelBody>
      <PanelFoot>
        <Button type="submit" look="primary">
          {existing ? "Save changes" : "Add guest"}
        </Button>
        <Button look="quiet" onClick={backPanel}>
          Cancel
        </Button>
      </PanelFoot>
    </form>
  );
}
