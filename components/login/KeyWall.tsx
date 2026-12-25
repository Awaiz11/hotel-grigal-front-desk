"use client";

import { useEffect, useImperativeHandle, useRef, useState, type Ref } from "react";
import { cx } from "@/lib/format";
import { useNight } from "@/lib/light";
import { hangingTagPath } from "@/lib/shape";
import type { KeyScene } from "./keyScene";

export interface KeyWallHandle {
  take: () => Promise<void>;
  box: () => DOMRect;
}

/** The wall beside the sign-in form, with the front desk key on its hook. */
export function KeyWall({ ref, className }: { ref: Ref<KeyWallHandle>; className?: string }) {
  const wall = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const scene = useRef<KeyScene | null>(null);
  const [mode, setMode] = useState<"loading" | "live" | "flat">("loading");
  const night = useNight();
  const nightNow = useRef(night);

  useEffect(() => {
    nightNow.current = night;
    scene.current?.setNight(night);
  }, [night]);

  useEffect(() => {
    let gone = false;
    const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
    import("./keyScene")
      .then(({ mountKeyScene }) =>
        gone || !canvas.current ? null : mountKeyScene(canvas.current, { night: nightNow.current, still }),
      )
      .then((mounted) => {
        if (!mounted) return;
        if (gone) return mounted.dispose();
        scene.current = mounted;
        setMode("live");
      })
      // No WebGL here, so the key is drawn instead.
      .catch(() => !gone && setMode("flat"));
    return () => {
      gone = true;
      scene.current?.dispose();
      scene.current = null;
    };
  }, []);

  useImperativeHandle(ref, () => ({
    take: () => scene.current?.take() ?? Promise.resolve(),
    box: () => wall.current!.getBoundingClientRect(),
  }));

  return (
    <div ref={wall} className={cx("relative overflow-hidden bg-lacquer", className)}>
      <canvas
        ref={canvas}
        aria-hidden="true"
        className={cx(
          "absolute inset-0 size-full touch-pan-y transition-opacity duration-500",
          mode === "live" ? "opacity-100" : "opacity-0",
        )}
      />
      {mode === "flat" && <FlatKey />}
    </div>
  );
}

function FlatKey() {
  const plate = hangingTagPath(120, 240, 66, 14);
  const line = hangingTagPath(120, 240, 66, 12, 9);
  return (
    <svg viewBox="0 0 240 330" className="absolute inset-0 m-auto h-[70%]" aria-hidden="true">
      <circle cx="120" cy="22" r="13" fill="#c0923f" />
      <path d="M120 24v24" stroke="#e2bd72" strokeWidth="8" strokeLinecap="round" />
      <circle cx="120" cy="66" r="20" fill="none" stroke="#e2bd72" strokeWidth="5" />
      <g transform="translate(60 72)">
        <path d={plate} fill="#f0a81e" stroke="#a06a00" />
        <path d={line} fill="none" stroke="#57101f" strokeOpacity="0.6" strokeWidth="1.5" />
        <circle cx="60" cy="24" r="8" fill="var(--lacquer)" />
        <text x="60" y="108" textAnchor="middle" className="door" fontSize="24" fill="#57101f">
          Hotel
        </text>
        <text x="60" y="148" textAnchor="middle" className="door" fontSize="44" fill="#57101f">
          Grigal
        </text>
      </g>
    </svg>
  );
}
