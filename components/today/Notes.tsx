"use client";

import { useState } from "react";
import { cx } from "@/lib/format";
import { useDesk } from "@/lib/store";
import { Button, Input } from "../controls";
import { CheckIcon } from "../icons";

/** What one shift leaves for the next. */
export function Notes() {
  const { notes, addNote, toggleNote } = useDesk();
  const [text, setText] = useState("");

  return (
    <section aria-labelledby="notes-title">
      <h2 id="notes-title" className="display text-head">
        For the next shift
      </h2>
      <form
        className="mt-4 flex gap-2"
        onSubmit={(event) => {
          event.preventDefault();
          if (!text.trim()) return;
          addNote(text.trim());
          setText("");
        }}
      >
        <Input
          aria-label="Write a note"
          placeholder="Write a note"
          value={text}
          maxLength={140}
          onChange={(event) => setText(event.target.value)}
        />
        <Button type="submit" disabled={!text.trim()}>
          Add
        </Button>
      </form>
      <ul className="mt-2">
        {notes.map((note) => (
          <li key={note.id}>
            <label className="flex min-h-12 cursor-pointer items-start gap-3 border-b border-line-soft py-3 leading-snug">
              <input
                type="checkbox"
                checked={note.done}
                onChange={() => toggleNote(note.id)}
                className="peer sr-only"
              />
              <span
                className={cx(
                  "grid size-5 shrink-0 place-items-center rounded-[4px] border peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-ink",
                  note.done ? "border-primary bg-primary text-on-primary" : "border-mute bg-raise",
                )}
              >
                {note.done && <CheckIcon className="size-4" strokeWidth={2.4} />}
              </span>
              <span className={cx(note.done && "text-mute line-through decoration-1")}>{note.text}</span>
            </label>
          </li>
        ))}
      </ul>
    </section>
  );
}
