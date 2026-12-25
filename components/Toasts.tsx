"use client";

import { AnimatePresence, motion } from "motion/react";
import { useEffect, useState } from "react";
import { cx } from "@/lib/format";
import { useUi, type Toast } from "@/lib/ui";
import { CloseIcon } from "./icons";

const STAY_MS = 6500;

export function Toasts() {
  const toasts = useUi((s) => s.toasts);
  return (
    <div
      role="status"
      aria-live="polite"
      className="pointer-events-none fixed right-3 bottom-[calc(76px+env(safe-area-inset-bottom))] left-3 z-[90] flex flex-col items-start gap-2 md:right-auto md:bottom-6 md:left-8"
    >
      <AnimatePresence initial={false} mode="popLayout">
        {toasts.map((toast) => (
          <ToastRow key={toast.id} toast={toast} />
        ))}
      </AnimatePresence>
    </div>
  );
}

function ToastRow({ toast }: { toast: Toast }) {
  const dismiss = useUi((s) => s.dismissToast);
  const [held, setHeld] = useState(false);

  useEffect(() => {
    if (held) return;
    const timer = setTimeout(() => dismiss(toast.id), STAY_MS);
    return () => clearTimeout(timer);
  }, [held, dismiss, toast.id]);

  return (
    <motion.div
      layout
      initial={{ opacity: 0, x: -24 }}
      animate={{ opacity: 1, x: 0 }}
      exit={{ opacity: 0, transition: { duration: 0.12 } }}
      transition={{ type: "spring", stiffness: 480, damping: 38 }}
      onPointerEnter={() => setHeld(true)}
      onPointerLeave={() => setHeld(false)}
      className={cx(
        "pointer-events-auto flex max-w-full items-center gap-1 rounded-md py-1 pr-1 pl-4 text-ui shadow-[var(--lift)]",
        toast.kind === "done"
          ? "bg-[#15262e] text-[#f0f5f5] night:bg-[#f0f5f5] night:text-[#15262e]"
          : "bg-[#8d1b35] text-white",
      )}
    >
      <span className="py-2 pr-2 leading-snug">{toast.message}</span>
      {toast.undo && (
        <button
          type="button"
          className="h-9 rounded px-3 font-semibold text-[#ffc864] outline-current hover:bg-white/10 night:text-[#8d1b35] night:hover:bg-black/5"
          onClick={() => {
            toast.undo?.();
            dismiss(toast.id);
          }}
        >
          Undo
        </button>
      )}
      <button
        type="button"
        aria-label="Dismiss"
        className="grid size-9 shrink-0 place-items-center rounded opacity-70 outline-current hover:opacity-100"
        onClick={() => dismiss(toast.id)}
      >
        <CloseIcon className="size-4" />
      </button>
    </motion.div>
  );
}
