"use client";

import { useRouter } from "next/navigation";
import { useRef, useState, useSyncExternalStore } from "react";
import { switchLight, useNight } from "@/lib/light";
import { useUi } from "@/lib/ui";
import { Button, Field, IconButton, Input } from "../controls";
import { MoonIcon, SunIcon } from "../icons";
import { looksLikeEmail } from "../panels/GuestForm";
import { Mark } from "../Shell";
import { KeyWall, type KeyWallHandle } from "./KeyWall";

const PORTFOLIO = "https://portfolio1-hazel-seven.vercel.app";

export function LoginPage() {
  const router = useRouter();
  const night = useNight();
  const setCurtain = useUi((s) => s.setCurtain);
  const wall = useRef<KeyWallHandle>(null);
  const greeting = useGreeting();

  const [email, setEmail] = useState("rita@grigal.example");
  const [password, setPassword] = useState("front-desk-demo");
  const [visible, setVisible] = useState(false);
  const [tried, setTried] = useState(false);
  const [opening, setOpening] = useState(false);

  const errors = {
    email: !email.trim()
      ? "Write your work email."
      : !looksLikeEmail(email.trim())
        ? "This email is missing a part. It should look like name@example.com."
        : undefined,
    password: password ? undefined : "Write your password.",
  };

  const open = async () => {
    setTried(true);
    if (errors.email || errors.password || opening) return;
    setOpening(true);
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) {
      router.push("/today");
      return;
    }
    // The key leaves its hook, then the wall itself becomes the key board.
    router.prefetch("/today");
    await wall.current?.take();
    setCurtain(wall.current!.box());
  };

  return (
    <main className="grid min-h-dvh grid-rows-[minmax(280px,42dvh)_1fr] md:grid-cols-[1.25fr_1fr] md:grid-rows-1">
      <KeyWall ref={wall} />

      <div className="flex flex-col px-5 pt-4 pb-6 md:px-[clamp(32px,5vw,88px)] md:py-7">
        <div className="flex items-center justify-between">
          <span className="flex items-center gap-2.5">
            <Mark />
            <span className="text-[1.125rem] leading-none font-bold [font-stretch:112%]">Hotel Grigal</span>
          </span>
          <IconButton label={night ? "Switch to day" : "Switch to night"} className="-mr-2" onClick={(event) => switchLight(event.currentTarget)}>
            {night ? <SunIcon /> : <MoonIcon />}
          </IconButton>
        </div>

        <form
          className="my-auto w-full max-w-[420px] py-8"
          noValidate
          onSubmit={(event) => {
            event.preventDefault();
            void open();
          }}
        >
          <h1 className="display text-[clamp(2.5rem,4.6vw,3.75rem)] leading-[0.98]">{greeting}, Rita.</h1>
          <p className="mt-3 text-name text-mute">
            This is a demo, so your sign-in is filled in. Nothing you type here is kept or sent.
          </p>

          <div className="mt-8 space-y-5">
            <Field label="Work email" error={tried ? errors.email : undefined}>
              {(ids) => (
                <Input {...ids} type="email" value={email} autoComplete="off" onChange={(event) => setEmail(event.target.value)} />
              )}
            </Field>
            <Field label="Password" error={tried ? errors.password : undefined}>
              {(ids) => (
                <div className="relative">
                  <Input
                    {...ids}
                    type={visible ? "text" : "password"}
                    value={password}
                    autoComplete="off"
                    className="pr-16"
                    onChange={(event) => setPassword(event.target.value)}
                  />
                  <button
                    type="button"
                    aria-pressed={visible}
                    className="absolute inset-y-1 right-1 rounded px-2.5 text-note font-semibold text-mute hover:bg-hover hover:text-ink"
                    onClick={() => setVisible(!visible)}
                  >
                    {visible ? "Hide" : "Show"}
                  </button>
                </div>
              )}
            </Field>
          </div>

          <Button type="submit" look="primary" disabled={opening} className="mt-7 h-12 w-full text-[1rem] md:h-12">
            Sign in
          </Button>
        </form>

        <p className="text-note text-mute">
          Hotel Grigal is an invented hotel. Designed and built by{" "}
          <a href={PORTFOLIO} className="rounded font-semibold text-ink underline decoration-line decoration-2 underline-offset-[3px] hover:decoration-current">
            Aawaiz Ijaz
          </a>
          .
        </p>
      </div>
    </main>
  );
}

const noChange = () => () => {};

function useGreeting() {
  return useSyncExternalStore(
    noChange,
    () => {
      const hour = new Date().getHours();
      return hour < 5 ? "Good evening" : hour < 12 ? "Good morning" : hour < 18 ? "Good afternoon" : "Good evening";
    },
    () => "Hello",
  );
}
