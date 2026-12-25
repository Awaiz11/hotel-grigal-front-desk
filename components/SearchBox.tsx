"use client";

import { AnimatePresence, motion } from "motion/react";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { relativeDay } from "@/lib/dates";
import { cx, searchable } from "@/lib/format";
import { roomState, STATE_LABEL, summariseGuests } from "@/lib/hotel";
import { switchLight, useNight } from "@/lib/light";
import { useDesk } from "@/lib/store";
import type { Tone } from "@/lib/types";
import { useUi } from "@/lib/ui";
import { SearchIcon } from "./icons";
import { KeyTag } from "./KeyTag";

interface Hit {
  id: string;
  group: "Guests" | "Rooms" | "Go to" | "Do";
  title: string;
  detail?: string;
  tag?: { number: string; tone: Tone };
  run: () => void;
}

export function SearchBox() {
  const open = useUi((s) => s.searching);
  return <AnimatePresence>{open && <Dialog />}</AnimatePresence>;
}

function Dialog() {
  const setSearching = useUi((s) => s.setSearching);
  const [query, setQuery] = useState("");
  const [active, setActive] = useState(0);
  const input = useRef<HTMLInputElement>(null);
  const list = useRef<HTMLUListElement>(null);
  const hits = useHits(query);

  const close = () => setSearching(false);
  const run = (hit: Hit | undefined) => {
    if (!hit) return;
    close();
    hit.run();
  };

  useEffect(() => {
    const before = document.activeElement as HTMLElement | null;
    input.current?.focus();
    return () => {
      // Panels opened from here take the focus themselves.
      setTimeout(() => {
        if (document.activeElement === document.body) before?.focus?.();
      }, 0);
    };
  }, []);

  useEffect(() => {
    list.current?.querySelector(`[data-index="${active}"]`)?.scrollIntoView({ block: "nearest" });
  }, [active]);

  return (
    <div
      className="fixed inset-0 z-[70] flex justify-center px-3 pt-[max(12px,12vh)]"
      onKeyDown={(event) => {
        if (event.key === "Escape") {
          event.stopPropagation();
          close();
        }
        if (event.key === "Tab") event.preventDefault();
      }}
    >
      <motion.div
        className="absolute inset-0 bg-[var(--scrim)]"
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        transition={{ duration: 0.14 }}
        onClick={close}
      />
      <motion.div
        role="dialog"
        aria-modal="true"
        aria-label="Find a guest or room"
        initial={{ opacity: 0, scale: 0.98, y: -8 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        exit={{ opacity: 0, transition: { duration: 0.1 } }}
        transition={{ type: "spring", stiffness: 520, damping: 36 }}
        className="relative flex h-fit max-h-[min(560px,76vh)] w-full max-w-[600px] flex-col overflow-hidden rounded-lg border border-line bg-raise shadow-[var(--lift)]"
      >
        <div className="flex items-center gap-3 border-b border-line px-4">
          <SearchIcon className="shrink-0 text-mute" />
          <input
            ref={input}
            value={query}
            onChange={(event) => {
              setQuery(event.target.value);
              setActive(0);
            }}
            onKeyDown={(event) => {
              if (event.key === "ArrowDown") {
                event.preventDefault();
                setActive((i) => Math.min(i + 1, hits.length - 1));
              }
              if (event.key === "ArrowUp") {
                event.preventDefault();
                setActive((i) => Math.max(i - 1, 0));
              }
              if (event.key === "Enter") run(hits[active]);
            }}
            role="combobox"
            aria-expanded="true"
            aria-controls="search-hits"
            aria-activedescendant={hits[active] ? `hit-${hits[active].id}` : undefined}
            aria-label="Name, room number or page"
            placeholder="Name, room number or page"
            autoComplete="off"
            spellCheck={false}
            className="h-14 min-w-0 flex-1 bg-transparent text-[1.0625rem] outline-none placeholder:text-mute"
          />
          <button type="button" onClick={close} className="rounded px-2 py-1 text-note font-semibold text-mute hover:bg-hover">
            Close
          </button>
        </div>

        {hits.length === 0 ? (
          <p className="px-5 py-8 text-mute">
            Nothing matches “{query}”. Try a surname, a country or a room number.
          </p>
        ) : (
          <ul ref={list} id="search-hits" role="listbox" aria-label="Results" className="overflow-y-auto p-2">
            {hits.map((hit, index) => (
              <Row
                key={hit.id}
                hit={hit}
                index={index}
                active={index === active}
                heading={hits[index - 1]?.group !== hit.group ? hit.group : null}
                onPoint={() => setActive(index)}
                onRun={() => run(hit)}
              />
            ))}
          </ul>
        )}
      </motion.div>
    </div>
  );
}

function Row({
  hit,
  index,
  active,
  heading,
  onPoint,
  onRun,
}: {
  hit: Hit;
  index: number;
  active: boolean;
  heading: ReactNode;
  onPoint: () => void;
  onRun: () => void;
}) {
  return (
    <>
      {heading && (
        <li role="presentation" className="px-3 pt-3 pb-1.5 text-note font-semibold text-mute first:pt-1.5">
          {heading}
        </li>
      )}
      <li
        id={`hit-${hit.id}`}
        role="option"
        aria-selected={active}
        data-index={index}
        onPointerMove={onPoint}
        onClick={onRun}
        className={cx("flex min-h-12 cursor-pointer items-center gap-3 rounded-md px-3 py-1.5", active && "bg-hover")}
      >
        {hit.tag && <KeyTag number={hit.tag.number} tone={hit.tag.tone} size={24} />}
        <span className="min-w-0 truncate font-semibold">{hit.title}</span>
        {hit.detail && <span className="ml-auto shrink-0 pl-3 text-note text-mute">{hit.detail}</span>}
      </li>
    </>
  );
}

function useHits(query: string): Hit[] {
  const { rooms, guests, stays, today } = useDesk();
  const router = useRouter();
  const night = useNight();
  const openPanel = useUi((s) => s.openPanel);

  const people = useMemo(() => summariseGuests(guests, stays), [guests, stays]);

  return useMemo(() => {
    const words = searchable(query.trim()).split(/\s+/).filter(Boolean);
    const matches = (text: string) => {
      const haystack = searchable(text);
      return words.every((word) => haystack.includes(word));
    };

    const pages: Hit[] = [
      ["Today", "/today", "Keys, arrivals and departures"],
      ["Calendar", "/calendar", "Move and extend bookings"],
      ["Rooms", "/rooms", "Floor plan and cleaning"],
      ["Guests", "/guests", "Everyone who has stayed"],
    ].map(([title, href, detail]) => ({
      id: `page${href.slice(1)}`,
      group: "Go to",
      title,
      detail,
      run: () => router.push(href),
    }));

    const actions: Hit[] = [
      { id: "do-booking", group: "Do", title: "New booking", run: () => openPanel({ type: "new-stay" }) },
      { id: "do-guest", group: "Do", title: "Add a guest", run: () => openPanel({ type: "guest-form" }) },
      { id: "do-light", group: "Do", title: night ? "Switch to day" : "Switch to night", run: () => switchLight() },
    ];

    if (words.length === 0) return [...actions, ...pages];

    const guestHits: Hit[] = people
      .filter((p) => matches(`${p.guest.name} ${p.guest.country} ${p.inHouse?.roomId ?? ""}`))
      .sort((a, b) => Number(!!b.inHouse) - Number(!!a.inHouse) || (a.next?.start ?? 1e9) - (b.next?.start ?? 1e9))
      .slice(0, 6)
      .map((p) => ({
        id: `guest-${p.guest.id}`,
        group: "Guests",
        title: p.guest.name,
        detail: p.inHouse
          ? `In room ${p.inHouse.roomId}`
          : p.next
            ? `Arrives ${relativeDay(p.next.start, today)}`
            : p.last
              ? `Left ${relativeDay(p.last.end, today)}`
              : p.guest.country,
        run: () => openPanel({ type: "guest", id: p.guest.id }),
      }));

    const roomHits: Hit[] = rooms
      .filter((room) => matches(`room ${room.id} ${room.kind} ${STATE_LABEL[roomState(room, stays, today)]}`))
      .slice(0, 6)
      .map((room) => {
        const state = roomState(room, stays, today);
        return {
          id: `room-${room.id}`,
          group: "Rooms",
          title: `Room ${room.id}`,
          detail: `${room.kind}, ${STATE_LABEL[state].toLowerCase()}`,
          tag: { number: room.id, tone: state },
          run: () => openPanel({ type: "room", id: room.id }),
        };
      });

    const other = [...pages, ...actions].filter((hit) => matches(`${hit.title} ${hit.detail ?? ""}`));
    const byNumber = /^\d/.test(query.trim());
    return byNumber ? [...roomHits, ...guestHits, ...other] : [...guestHits, ...roomHits, ...other];
  }, [query, people, rooms, stays, today, night, router, openPanel]);
}
