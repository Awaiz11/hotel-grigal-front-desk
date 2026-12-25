"use client";

import { AnimatePresence, motion, useDragControls } from "motion/react";
import { useEffect, useRef, type ReactNode } from "react";
import { useHotkey, useMedia } from "@/lib/hooks";
import { useUi, type Panel } from "@/lib/ui";
import { IconButton } from "../controls";
import { BackIcon, CloseIcon } from "../icons";
import { GuestForm } from "./GuestForm";
import { GuestPanel } from "./GuestPanel";
import { RoomForm } from "./RoomForm";
import { RoomPanel } from "./RoomPanel";
import { StayForm } from "./StayForm";
import { StayPanel } from "./StayPanel";

export function Panels() {
  const panel = useUi((s) => s.panels.at(-1));
  return <AnimatePresence>{panel && <Sheet panel={panel} />}</AnimatePresence>;
}

/** Slides in from the side on a desk, and up from the bottom on a phone. */
function Sheet({ panel }: { panel: Panel }) {
  const wide = useMedia("(min-width: 768px)");
  const { backPanel, closePanels } = useUi();
  const deep = useUi((s) => s.panels.length > 1);
  const sheet = useRef<HTMLDivElement>(null);
  const drag = useDragControls();
  const key = `${panel.type}-${"id" in panel ? panel.id : ""}`;

  useEffect(() => {
    const before = document.activeElement as HTMLElement | null;
    return () => before?.focus?.({ preventScroll: true });
  }, []);

  useEffect(() => {
    sheet.current?.focus({ preventScroll: true });
    sheet.current?.querySelector("[data-scroll]")?.scrollTo(0, 0);
  }, [key]);

  // Listens on the window, so it still works when the focused field has just gone.
  useHotkey((event) => {
    if (event.key === "Escape" && !useUi.getState().searching) backPanel();
  });

  const away = wide ? { x: "100%", y: 0 } : { x: 0, y: "100%" };

  return (
    <div className="fixed inset-0 z-[60]">
      <motion.div
        className="absolute inset-0 bg-[var(--scrim)]"
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        transition={{ duration: 0.2 }}
        onClick={closePanels}
      />
      <motion.div
        ref={sheet}
        role="dialog"
        aria-modal="true"
        aria-labelledby="panel-title"
        tabIndex={-1}
        initial={away}
        animate={{ x: 0, y: 0 }}
        exit={{ ...away, transition: { duration: 0.2, ease: [0.5, 0, 0.8, 0.4] } }}
        transition={{ type: "spring", stiffness: 420, damping: 42 }}
        drag={wide ? false : "y"}
        dragControls={drag}
        dragListener={false}
        dragConstraints={{ top: 0, bottom: 0 }}
        dragElastic={{ top: 0, bottom: 0.7 }}
        onDragEnd={(_, info) => {
          if (info.offset.y > 120 || info.velocity.y > 600) closePanels();
        }}
        className="absolute inset-x-0 bottom-0 flex max-h-[92dvh] flex-col rounded-t-xl bg-sheet shadow-[var(--lift)] outline-none md:inset-y-0 md:left-auto md:max-h-none md:w-[480px] md:rounded-none md:border-l md:border-line"
      >
        <div className="flex shrink-0 items-center px-2 pt-2 md:px-3 md:pt-3">
          {deep ? (
            <IconButton label="Back" onClick={backPanel}>
              <BackIcon />
            </IconButton>
          ) : (
            <span className="w-11" />
          )}
          <div
            className="flex h-11 flex-1 touch-none items-center justify-center md:invisible"
            onPointerDown={(event) => drag.start(event)}
            aria-hidden="true"
          >
            <span className="h-1 w-10 rounded-full bg-line" />
          </div>
          <IconButton label="Close" onClick={closePanels}>
            <CloseIcon />
          </IconButton>
        </div>
        <Content key={key} panel={panel} />
      </motion.div>
    </div>
  );
}

function Content({ panel }: { panel: Panel }) {
  switch (panel.type) {
    case "room":
      return <RoomPanel id={panel.id} />;
    case "stay":
      return <StayPanel id={panel.id} />;
    case "guest":
      return <GuestPanel id={panel.id} />;
    case "new-stay":
      return <StayForm {...panel} />;
    case "guest-form":
      return <GuestForm id={panel.id} />;
    case "room-form":
      return <RoomForm id={panel.id} />;
  }
}

/* --------------------------------------------------- parts panels share */

export function PanelBody({ children }: { children: ReactNode }) {
  return (
    <div data-scroll className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-5 pb-8 md:px-7">
      {children}
    </div>
  );
}

export function PanelFoot({ children }: { children: ReactNode }) {
  return (
    <div className="flex shrink-0 flex-wrap items-center gap-2 border-t border-line bg-sheet px-5 pt-3 pb-[calc(12px+env(safe-area-inset-bottom))] md:px-7 md:py-4">
      {children}
    </div>
  );
}

export function PanelTitle({ children }: { children: ReactNode }) {
  return (
    <h2 id="panel-title" className="display text-[2rem] leading-[1.02]">
      {children}
    </h2>
  );
}

export function Section({ title, aside, children }: { title: string; aside?: ReactNode; children: ReactNode }) {
  return (
    <section className="mt-7 border-t border-line pt-4">
      <div className="mb-2.5 flex min-h-8 items-center justify-between gap-3">
        <h3 className="font-semibold">{title}</h3>
        {aside}
      </div>
      {children}
    </section>
  );
}

export function Facts({ children }: { children: ReactNode }) {
  return <dl className="grid grid-cols-[minmax(96px,30%)_1fr] gap-x-4 gap-y-2.5">{children}</dl>;
}

export function Fact({ term, children }: { term: string; children: ReactNode }) {
  return (
    <>
      <dt className="text-mute">{term}</dt>
      <dd className="min-w-0 break-words">{children}</dd>
    </>
  );
}

/** Text that opens another panel. */
export function LinkButton({ children, onClick }: { children: ReactNode; onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="rounded text-left font-semibold underline decoration-line decoration-2 underline-offset-[3px] transition-colors hover:decoration-current"
    >
      {children}
    </button>
  );
}
