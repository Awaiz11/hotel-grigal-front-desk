"use client";

import { useCallback, useState, type ReactNode } from "react";
import { cx } from "@/lib/format";
import { DownIcon } from "./icons";

export interface Sort<K extends string> {
  key: K;
  down: boolean;
}

export function useSort<K extends string>(first: K, down = false) {
  const [sort, setSort] = useState<Sort<K>>({ key: first, down });
  const toggle = useCallback(
    (key: K) => setSort((s) => ({ key, down: s.key === key ? !s.down : false })),
    [],
  );
  const compare = useCallback(
    (a: string | number, b: string | number) => {
      const order = typeof a === "string" ? a.localeCompare(String(b)) : a === b ? 0 : a < Number(b) ? -1 : 1;
      return sort.down ? -order : order;
    },
    [sort.down],
  );
  return { sort, toggle, compare };
}

export function SortHead<K extends string>({
  id,
  sort,
  onSort,
  right,
  className,
  children,
}: {
  id: K;
  sort: Sort<K>;
  onSort: (id: K) => void;
  right?: boolean;
  className?: string;
  children: ReactNode;
}) {
  const on = sort.key === id;
  const arrow = (
    <DownIcon className={cx("size-4 transition-transform", !on && "opacity-0", on && !sort.down && "rotate-180")} />
  );
  return (
    <th scope="col" aria-sort={on ? (sort.down ? "descending" : "ascending") : undefined} className={cx("py-1", right && "text-right", className)}>
      <button
        type="button"
        onClick={() => onSort(id)}
        className={cx("-mx-1.5 inline-flex h-9 items-center gap-1 rounded px-1.5 font-semibold hover:text-ink", on && "text-ink")}
      >
        {right && arrow}
        {children}
        {!right && arrow}
      </button>
    </th>
  );
}
