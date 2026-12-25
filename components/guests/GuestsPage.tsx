"use client";

import { useMemo, useState } from "react";
import { relativeDay } from "@/lib/dates";
import { count, cx, euro, searchable } from "@/lib/format";
import { summariseGuests, type GuestSummary } from "@/lib/hotel";
import { useDesk } from "@/lib/store";
import { useUi } from "@/lib/ui";
import { Button, Input, Segmented } from "../controls";
import { PlusIcon, SearchIcon } from "../icons";
import { KeyTag } from "../KeyTag";
import { SortHead, useSort } from "../SortHead";

type Filter = "all" | "in" | "next" | "past";
type SortKey = "soon" | "name" | "country" | "nights" | "spent";

const PAGE = 30;

export function GuestsPage() {
  const { guests, stays, today, ready } = useDesk();
  const openPanel = useUi((s) => s.openPanel);
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<Filter>("all");
  const [limit, setLimit] = useState(PAGE);
  const { sort, toggle, compare } = useSort<SortKey>("soon");

  const people = useMemo(() => summariseGuests(guests, stays), [guests, stays]);
  const inside = useMemo(
    () => stays.reduce((n, s) => n + (s.status === "in" ? s.adults + s.children : 0), 0),
    [stays],
  );

  const shown = useMemo(() => {
    const words = searchable(query.trim()).split(/\s+/).filter(Boolean);
    const value = (p: GuestSummary) =>
      ({
        soon: soonness(p, today),
        name: p.guest.name,
        country: p.guest.country,
        nights: p.nights,
        spent: p.spent,
      })[sort.key];
    return people
      .filter(
        (p) =>
          (filter === "all" ||
            (filter === "in" && p.inHouse) ||
            (filter === "next" && p.next && !p.inHouse) ||
            (filter === "past" && p.last && !p.inHouse && !p.next)) &&
          words.every((w) => searchable(`${p.guest.name} ${p.guest.country} ${p.guest.email} ${p.inHouse?.roomId ?? ""}`).includes(w)),
      )
      .sort((a, b) => compare(value(a), value(b)) || a.guest.name.localeCompare(b.guest.name));
  }, [people, query, filter, sort, compare, today]);

  return (
    <div className="mx-auto w-full max-w-[1560px] px-4 pt-6 pb-14 md:px-8 md:pt-8">
      <div className="mb-7 flex flex-wrap items-end justify-between gap-x-8 gap-y-5">
        <h1 className="display text-[clamp(2.25rem,4.6vw,3.25rem)] leading-none">
          {ready ? `${count(inside, "person is", "people are")} staying with us.` : "Guests"}
        </h1>
        <Button className="w-full sm:w-auto" onClick={() => openPanel({ type: "guest-form" })}>
          <PlusIcon className="size-[18px]" />
          Add a guest
        </Button>
      </div>

      <div className="mb-3 flex flex-wrap items-center gap-3">
        <div className="relative w-full sm:w-80">
          <SearchIcon className="pointer-events-none absolute top-1/2 left-3 size-[18px] -translate-y-1/2 text-mute" />
          <Input
            type="search"
            aria-label="Find a guest"
            placeholder="Name, country or room"
            className="pl-9"
            value={query}
            onChange={(event) => {
              setQuery(event.target.value);
              setLimit(PAGE);
            }}
          />
        </div>
        <Segmented<Filter>
          label="Which guests"
          value={filter}
          className="max-w-full overflow-x-auto"
          options={[
            { value: "all", label: "Everyone" },
            { value: "in", label: "In house" },
            { value: "next", label: "Arriving" },
            { value: "past", label: "Past" },
          ]}
          onChange={(next) => {
            setFilter(next);
            setLimit(PAGE);
          }}
        />
        <p className="text-note text-mute sm:ml-auto" aria-live="polite">
          {ready && count(shown.length, "guest")}
        </p>
      </div>

      {ready && shown.length === 0 && (
        <div className="border-t border-line py-12">
          <p className="text-name font-semibold">Nobody by that name here.</p>
          <p className="mt-1 text-mute">Check the spelling, or add them as a new guest.</p>
          <div className="mt-4 flex gap-2">
            <Button look="primary" onClick={() => openPanel({ type: "guest-form" })}>
              Add a guest
            </Button>
            <Button
              onClick={() => {
                setQuery("");
                setFilter("all");
              }}
            >
              Show everyone
            </Button>
          </div>
        </div>
      )}

      {shown.length > 0 && (
        <>
          <table className="w-full table-fixed text-left">
            <thead className="text-note text-mute">
              <tr className="border-b border-line">
                <SortHead id="name" sort={sort} onSort={toggle} className="w-[46%] md:w-[28%]">Guest</SortHead>
                <SortHead id="country" sort={sort} onSort={toggle} className="hidden md:table-cell">From</SortHead>
                <SortHead id="soon" sort={sort} onSort={toggle} className="md:w-[26%]">Stay</SortHead>
                <SortHead id="nights" sort={sort} onSort={toggle} right className="hidden w-24 lg:table-cell">Nights</SortHead>
                <SortHead id="spent" sort={sort} onSort={toggle} right className="hidden w-28 sm:table-cell">Paid</SortHead>
              </tr>
            </thead>
            <tbody>
              {shown.slice(0, limit).map((person) => (
                <Row key={person.guest.id} person={person} today={today} onOpen={() => openPanel({ type: "guest", id: person.guest.id })} />
              ))}
            </tbody>
          </table>
          {shown.length > limit && (
            <Button className="mt-5" onClick={() => setLimit(limit + PAGE)}>
              Show {Math.min(PAGE, shown.length - limit)} more
            </Button>
          )}
        </>
      )}
    </div>
  );
}

function Row({ person, today, onOpen }: { person: GuestSummary; today: number; onOpen: () => void }) {
  const { guest, inHouse, next, last, nights, spent } = person;
  const leaving = inHouse && inHouse.end <= today;
  return (
    <tr className="cursor-pointer border-b border-line-soft transition-colors hover:bg-hover" onClick={onOpen}>
      <th scope="row" className="py-2.5 pr-4 font-normal">
        <button
          type="button"
          className="block max-w-full truncate rounded text-left text-name font-semibold"
          onClick={(event) => {
            event.stopPropagation();
            onOpen();
          }}
        >
          {guest.name}
        </button>
        <span className="block truncate text-note text-mute">
          <span className="md:hidden">{guest.country}</span>
          <span className="hidden md:inline">{guest.note || guest.email}</span>
        </span>
      </th>
      <td className="hidden truncate py-2.5 pr-4 md:table-cell">{guest.country}</td>
      <td className="py-2.5 pr-4">
        <span className="flex h-[46px] items-center gap-3">
          {inHouse && <KeyTag number={inHouse.roomId} tone={leaving ? "leaving" : "in"} size={26} />}
          <span className={cx("min-w-0 leading-snug", !inHouse && !next && "text-mute")}>
            {inHouse
              ? leaving
                ? "Leaves today"
                : `Until ${relativeDay(inHouse.end, today)}`
              : next
                ? `Arrives ${relativeDay(next.start, today)}`
                : last
                  ? `Left ${relativeDay(last.end, today)}`
                  : "No stays yet"}
          </span>
        </span>
      </td>
      <td className="hidden py-2.5 text-right tabular-nums lg:table-cell">{nights || ""}</td>
      <td className="hidden py-2.5 text-right tabular-nums sm:table-cell">{spent ? euro(spent) : ""}</td>
    </tr>
  );
}

/** People in the house first, then the next to arrive, then the last to leave. */
function soonness(p: GuestSummary, today: number) {
  if (p.inHouse) return p.inHouse.end - today;
  if (p.next) return 1000 + p.next.start - today;
  if (p.last) return 2000 + today - p.last.end;
  return 9000;
}
