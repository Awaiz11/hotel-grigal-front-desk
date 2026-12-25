"use client";

import { useSyncExternalStore } from "react";
import { flushSync } from "react-dom";
import { LIGHT_KEY } from "./light-script";

const listeners = new Set<() => void>();
const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => void listeners.delete(listener);
};
const isNight = () => document.documentElement.dataset.desk === "night";

export function useNight() {
  return useSyncExternalStore(subscribe, isNight, () => false);
}

/** Turns the desk to night or back. The light leaves toward `origin`. */
export function switchLight(origin?: Element | null) {
  const root = document.documentElement;
  const toNight = !isNight();
  const apply = () => {
    root.dataset.desk = toNight ? "night" : "day";
    document.querySelectorAll<HTMLMetaElement>('meta[name="theme-color"]').forEach((meta) => {
      meta.content = toNight ? "#0e1e26" : "#e7edef";
    });
    flushSync(() => listeners.forEach((listener) => listener()));
    try {
      localStorage.setItem(LIGHT_KEY, toNight ? "night" : "day");
    } catch {
      // Not remembered for next time, and nothing else is affected.
    }
  };

  const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
  if (still || !("startViewTransition" in document)) {
    apply();
    return;
  }

  const box = origin?.getBoundingClientRect();
  const x = box ? box.left + box.width / 2 : innerWidth / 2;
  const y = box ? box.top + box.height / 2 : 0;
  const reach = Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y));

  root.dataset.turning = toNight ? "night" : "day";
  const transition = document.startViewTransition(apply);
  transition.ready
    .then(() => {
      const lit = `circle(${reach}px at ${x}px ${y}px)`;
      const dark = `circle(0px at ${x}px ${y}px)`;
      root.animate(
        { clipPath: toNight ? [lit, dark] : [dark, lit] },
        {
          duration: 640,
          easing: "cubic-bezier(0.6, 0, 0.25, 1)",
          fill: "both",
          pseudoElement: `::view-transition-${toNight ? "old" : "new"}(root)`,
        },
      );
    })
    .catch(() => {});
  transition.finished.finally(() => delete root.dataset.turning);
}
