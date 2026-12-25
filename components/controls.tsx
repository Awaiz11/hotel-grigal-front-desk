"use client";

import { motion } from "motion/react";
import {
  useId,
  type ButtonHTMLAttributes,
  type ComponentProps,
  type ReactNode,
  type SelectHTMLAttributes,
  type TextareaHTMLAttributes,
} from "react";
import { cx } from "@/lib/format";
import { DownIcon } from "./icons";

/* --------------------------------------------------------------- buttons */

type ButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & {
  look?: "primary" | "plain" | "quiet" | "alert";
  size?: "md" | "sm";
};

export function Button({ look = "plain", size = "md", className, ...props }: ButtonProps) {
  return (
    <button
      type="button"
      className={cx(
        "inline-flex shrink-0 items-center justify-center gap-2 rounded-md font-semibold whitespace-nowrap transition-[background-color,border-color,transform] duration-150 active:translate-y-px disabled:pointer-events-none disabled:opacity-45",
        size === "md" ? "h-11 px-4 text-ui md:h-10" : "h-10 px-3 text-note md:h-8",
        look === "primary" && "bg-primary text-on-primary hover:bg-primary-hover",
        look === "plain" && "border border-line bg-raise hover:border-mute",
        look === "quiet" && "hover:bg-hover",
        look === "alert" && "text-alert hover:bg-hover",
        className,
      )}
      {...props}
    />
  );
}

export function IconButton({
  label,
  className,
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & { label: string }) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      className={cx(
        "grid size-11 shrink-0 place-items-center rounded-md transition-colors hover:bg-hover md:size-10",
        className,
      )}
      {...props}
    />
  );
}

/* ------------------------------------------------------------- one of few */

export function Segmented<T extends string>({
  label,
  value,
  options,
  onChange,
  className,
}: {
  label: string;
  value: T;
  options: { value: T; label: ReactNode }[];
  onChange: (value: T) => void;
  className?: string;
}) {
  const id = useId();
  return (
    <div
      role="radiogroup"
      aria-label={label}
      className={cx("inline-flex rounded-md border border-line bg-sheet p-0.5", className)}
      onKeyDown={(event) => {
        const step = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[event.key];
        if (!step) return;
        event.preventDefault();
        const index = options.findIndex((o) => o.value === value);
        const next = options[(index + step + options.length) % options.length];
        onChange(next.value);
        const group = event.currentTarget;
        requestAnimationFrame(() => group.querySelector<HTMLElement>("[aria-checked=true]")?.focus());
      }}
    >
      {options.map((option) => {
        const on = option.value === value;
        return (
          <button
            key={option.value}
            type="button"
            role="radio"
            aria-checked={on}
            tabIndex={on ? 0 : -1}
            onClick={() => onChange(option.value)}
            className={cx(
              "relative h-10 rounded-[4px] px-3 text-note font-semibold whitespace-nowrap transition-colors md:h-8",
              on ? "text-on-primary" : "text-mute hover:text-ink",
            )}
          >
            {on && (
              <motion.span
                layoutId={id}
                className="absolute inset-0 rounded-[4px] bg-primary"
                transition={{ type: "spring", stiffness: 520, damping: 40 }}
              />
            )}
            <span className="relative">{option.label}</span>
          </button>
        );
      })}
    </div>
  );
}

/* ---------------------------------------------------------------- fields */

const fieldLook =
  "w-full rounded-md border border-line bg-raise px-3 text-[1rem] md:text-ui transition-colors placeholder:text-mute/80 hover:border-mute focus-visible:border-ink focus-visible:outline-1 focus-visible:outline-offset-0 aria-invalid:border-alert";

export function Field({
  label,
  hint,
  error,
  children,
  className,
}: {
  label: string;
  hint?: string;
  error?: string;
  className?: string;
  children: (ids: { id: string; "aria-describedby"?: string; "aria-invalid"?: true }) => ReactNode;
}) {
  const id = useId();
  const note = error ?? hint;
  return (
    <div className={className}>
      <label htmlFor={id} className="mb-1.5 block text-note font-semibold">
        {label}
      </label>
      {children({
        id,
        "aria-describedby": note ? `${id}-note` : undefined,
        "aria-invalid": error ? true : undefined,
      })}
      {note && (
        <p id={`${id}-note`} className={cx("mt-1.5 text-note", error ? "text-alert" : "text-mute")}>
          {note}
        </p>
      )}
    </div>
  );
}

export function Input({ className, ...props }: ComponentProps<"input">) {
  return <input className={cx(fieldLook, "h-11 md:h-10", className)} {...props} />;
}

export function Textarea({ className, ...props }: TextareaHTMLAttributes<HTMLTextAreaElement>) {
  return <textarea className={cx(fieldLook, "resize-y py-2.5 leading-snug", className)} rows={3} {...props} />;
}

export function Select({ className, children, ...props }: SelectHTMLAttributes<HTMLSelectElement>) {
  return (
    <span className={cx("relative block", className)}>
      <select className={cx(fieldLook, "h-11 appearance-none pr-9 md:h-10")} {...props}>
        {children}
      </select>
      <DownIcon className="pointer-events-none absolute top-1/2 right-2.5 size-[18px] -translate-y-1/2 text-mute" />
    </span>
  );
}

/** Minus, number, plus. */
export function Stepper({
  label,
  value,
  min,
  max,
  onChange,
}: {
  label: string;
  value: number;
  min: number;
  max: number;
  onChange: (value: number) => void;
}) {
  const button =
    "grid h-full w-11 place-items-center text-lg leading-none hover:bg-hover disabled:pointer-events-none disabled:opacity-35 md:w-9";
  return (
    <div>
      <span className="mb-1.5 block text-note font-semibold">{label}</span>
      <div className="flex h-11 w-fit items-center overflow-hidden rounded-md border border-line bg-raise md:h-10">
        <button type="button" className={button} aria-label={`Fewer: ${label}`} disabled={value <= min} onClick={() => onChange(value - 1)}>
          −
        </button>
        <output aria-live="polite" className="w-7 text-center font-semibold tabular-nums">
          {value}
        </output>
        <button type="button" className={button} aria-label={`More: ${label}`} disabled={value >= max} onClick={() => onChange(value + 1)}>
          +
        </button>
      </div>
    </div>
  );
}
