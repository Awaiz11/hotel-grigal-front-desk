"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef } from "react";
import { useUi } from "@/lib/ui";

const pause = () => new Promise(requestAnimationFrame);

async function find(selector: string, wait: number) {
  const until = performance.now() + wait;
  while (performance.now() < until) {
    const element = document.querySelector(selector);
    if (element) return element;
    await pause();
  }
  return null;
}

const holeFor = (box: { top: number; right: number; bottom: number; left: number }, radius = 0) =>
  `inset(${box.top}px ${innerWidth - box.right}px ${innerHeight - box.bottom}px ${box.left}px round ${radius}px)`;

/**
 * After sign-in the lacquered wall spreads over the screen, then shrinks to the
 * exact place of the key board on the next page, where the keys are hung up.
 */
export function Curtain() {
  const from = useUi((s) => s.curtain);
  const setCurtain = useUi((s) => s.setCurtain);
  const router = useRouter();
  const cloth = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!from || !cloth.current) return;
    const element = cloth.current;
    let stopped = false;

    (async () => {
      const full = "inset(0px 0px 0px 0px round 0px)";
      await element.animate(
        { clipPath: [holeFor(from), full], opacity: [0, 1, 1] },
        { duration: 460, easing: "cubic-bezier(0.6, 0, 0.2, 1)", fill: "forwards" },
      ).finished;
      router.push("/today");

      const board = await find("[data-board]", 5000);
      await pause();
      await pause();
      if (stopped) return;
      if (board) {
        window.scrollTo(0, 0);
        const box = board.getBoundingClientRect();
        await element.animate(
          { clipPath: [full, holeFor(box, 10)] },
          { duration: 640, easing: "cubic-bezier(0.65, 0, 0.15, 1)", fill: "forwards" },
        ).finished;
      }
      if (!stopped) setCurtain(null);
    })().catch(() => setCurtain(null));

    return () => {
      stopped = true;
    };
  }, [from, router, setCurtain]);

  if (!from) return null;
  return <div ref={cloth} aria-hidden="true" className="fixed inset-0 z-[100] bg-lacquer opacity-0" />;
}
