"use client";

import { useEffect, useRef } from "react";
import { KEY_LANDED } from "@/lib/keys";
import { useUi, type Flight } from "@/lib/ui";
import { KeyTag } from "./KeyTag";

/** Keys on their way between the board and a guest. */
export function Flights() {
  const flights = useUi((s) => s.flights);
  return flights.map((flight) => <FlyingKey key={flight.id} flight={flight} />);
}

const STEPS = 18;

function FlyingKey({ flight }: { flight: Flight }) {
  const key = useRef<HTMLDivElement>(null);
  const before = useRef<HTMLDivElement>(null);
  const land = useUi((s) => s.land);

  useEffect(() => {
    const { from, to } = flight;
    const a = { x: from.left + from.width / 2, y: from.top + from.height / 2 };
    const b = { x: to.left + to.width / 2, y: to.top + to.height / 2 };
    const distance = Math.hypot(b.x - a.x, b.y - a.y);
    const lift = Math.min(190, 60 + distance * 0.16);
    const mid = { x: (a.x + b.x) / 2, y: Math.min(a.y, b.y) - lift };

    const frames = Array.from({ length: STEPS + 1 }, (_, i) => {
      const t = i / STEPS;
      const u = 1 - t;
      const x = u * u * a.x + 2 * u * t * mid.x + t * t * b.x;
      const y = u * u * a.y + 2 * u * t * mid.y + t * t * b.y;
      const width = from.width + (to.width - from.width) * t + Math.sin(t * Math.PI) * 10;
      const turn = Math.sin(t * Math.PI) * (b.x > a.x ? 22 : -22);
      return { transform: `translate(${x}px, ${y}px) translate(-50%, -50%) rotate(${turn}deg) scale(${width / 60})` };
    });

    const duration = Math.max(560, Math.min(880, 460 + distance * 0.42));
    const trip = key.current!.animate(frames, { duration, easing: "cubic-bezier(0.45, 0.05, 0.3, 1)", fill: "both" });
    before.current!.animate({ opacity: [1, 1, 0] }, { duration: duration * 0.8, fill: "both" });

    let done = false;
    const finish = () => {
      if (done) return;
      done = true;
      land(flight);
      // One frame later the key is hanging on its hook and can take the swing.
      requestAnimationFrame(() => window.dispatchEvent(new CustomEvent(KEY_LANDED, { detail: flight.roomId })));
    };
    trip.onfinish = finish;
    const safety = setTimeout(finish, duration + 400);
    return () => {
      clearTimeout(safety);
      trip.cancel();
    };
  }, [flight, land]);

  return (
    <div
      ref={key}
      className="pointer-events-none fixed top-0 left-0 z-[80] drop-shadow-[0_14px_10px_rgb(20_10_14/0.35)]"
      aria-hidden="true"
    >
      <KeyTag number={flight.roomId} tone={flight.toTone} size={60} />
      <div ref={before} className="absolute inset-0">
        <KeyTag number={flight.roomId} tone={flight.fromTone} size={60} />
      </div>
    </div>
  );
}
