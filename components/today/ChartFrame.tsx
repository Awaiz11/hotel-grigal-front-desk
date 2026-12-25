"use client";

import { useId, useState, type ReactNode } from "react";
import { Button } from "../controls";

/** A chart with its finding in words above it, and the same numbers as a table. */
export function ChartFrame({
  title,
  finding,
  head,
  rows,
  children,
}: {
  title: string;
  finding: ReactNode;
  head: string[];
  rows: (string | number)[][];
  children: ReactNode;
}) {
  const [table, setTable] = useState(false);
  const id = useId();
  return (
    <section aria-labelledby={id} className="min-w-0">
      <div className="flex items-start justify-between gap-4">
        <div>
          <h2 id={id} className="display text-head">
            {title}
          </h2>
          <p className="mt-1.5 text-mute">{finding}</p>
        </div>
        <Button size="sm" look="quiet" aria-pressed={table} onClick={() => setTable(!table)} className="-mr-3 text-mute">
          {table ? "Show chart" : "Show table"}
        </Button>
      </div>
      <div className="mt-5">
        {table ? (
          <div className="max-h-[264px] overflow-y-auto" tabIndex={0} role="region" aria-label={`${title}, table`}>
            <table className="w-full text-left tabular-nums">
              <thead className="sticky top-0 bg-page text-note text-mute">
                <tr className="border-b border-line">
                  {head.map((cell, i) => (
                    <th key={cell} scope="col" className={`py-2 font-semibold ${i > 0 ? "text-right" : ""}`}>
                      {cell}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {rows.map((row) => (
                  <tr key={row[0]} className="border-b border-line-soft">
                    {row.map((cell, i) =>
                      i === 0 ? (
                        <th key={i} scope="row" className="py-1.5 font-normal">
                          {cell}
                        </th>
                      ) : (
                        <td key={i} className="py-1.5 text-right">
                          {cell}
                        </td>
                      ),
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          children
        )}
      </div>
    </section>
  );
}

/** Follows a mark or crosshair and stays inside the chart. */
export function Readout({ x, y, width, children }: { x: number; y: number; width: number; children: ReactNode }) {
  const half = 88;
  const left = Math.max(half, Math.min(width - half, x));
  return (
    <div
      className="pointer-events-none absolute z-10 w-max max-w-[176px] -translate-x-1/2 -translate-y-full rounded-md border border-line bg-raise px-3 py-2 text-note leading-snug shadow-[var(--lift)]"
      style={{ left, top: Math.max(56, y - 10) }}
    >
      {children}
    </div>
  );
}
