"use client";

import { motion } from "motion/react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useSyncExternalStore, type ReactNode } from "react";
import { cx } from "@/lib/format";
import { useHotkey } from "@/lib/hooks";
import { switchLight, useNight } from "@/lib/light";
import { useDesk } from "@/lib/store";
import { useUi } from "@/lib/ui";
import { IconButton } from "./controls";
import { Flights } from "./Flights";
import { BoardIcon, CalendarIcon, GuestsIcon, MoonIcon, RoomsIcon, SearchIcon, SunIcon } from "./icons";
import { Panels } from "./panels/Panels";
import { SearchBox } from "./SearchBox";
import { Toasts } from "./Toasts";

const PAGES = [
  { href: "/today", label: "Today", icon: BoardIcon },
  { href: "/calendar", label: "Calendar", icon: CalendarIcon },
  { href: "/rooms", label: "Rooms", icon: RoomsIcon },
  { href: "/guests", label: "Guests", icon: GuestsIcon },
];

export function Shell({ children }: { children: ReactNode }) {
  const open = useDesk((s) => s.open);
  useEffect(() => {
    open();
    // A desk left open overnight starts the new day when someone comes back to it.
    document.addEventListener("visibilitychange", open);
    return () => document.removeEventListener("visibilitychange", open);
  }, [open]);

  const behind = useUi((s) => s.panels.length > 0 || s.searching);
  const setSearching = useUi((s) => s.setSearching);

  useHotkey((event) => {
    const typing = (event.target as HTMLElement).closest?.("input, textarea, select, [contenteditable]");
    const combo = (event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k";
    if (combo || (event.key === "/" && !typing && !behind)) {
      event.preventDefault();
      setSearching(true);
    }
  });

  return (
    <>
      <div inert={behind} className="flex min-h-dvh flex-col">
        <a
          href="#main"
          className="fixed top-2 left-2 z-50 -translate-y-20 rounded-md bg-primary px-4 py-2 font-semibold text-on-primary focus:translate-y-0"
        >
          Skip to content
        </a>
        <TopBar />
        <main id="main" className="flex flex-1 flex-col pb-[calc(76px+env(safe-area-inset-bottom))] md:pb-0">
          {children}
        </main>
        <BottomBar />
      </div>
      <Panels />
      <SearchBox />
      <Flights />
      <Toasts />
    </>
  );
}

function TopBar() {
  const path = usePathname();
  const night = useNight();
  const setSearching = useUi((s) => s.setSearching);

  return (
    <header className="sticky top-0 z-40 border-b border-line bg-page">
      <div className="flex h-14 items-center gap-1 px-4 md:h-16 md:px-8">
        <Link href="/today" className="mr-auto flex shrink-0 items-center gap-2.5 rounded-md whitespace-nowrap md:mr-4 lg:mr-8" aria-label="Hotel Grigal, today">
          <Mark />
          <span className="text-[1.125rem] leading-none font-bold [font-stretch:112%]">Hotel Grigal</span>
        </Link>

        <nav aria-label="Main" className="hidden h-full items-stretch md:flex">
          {PAGES.map((page) => {
            const here = path.startsWith(page.href);
            return (
              <Link
                key={page.href}
                href={page.href}
                aria-current={here ? "page" : undefined}
                className={cx(
                  "relative flex items-center px-3.5 text-ui font-semibold transition-colors focus-visible:-outline-offset-4 lg:px-4",
                  here ? "text-ink" : "text-mute hover:text-ink",
                )}
              >
                {page.label}
                {here && (
                  <motion.span
                    layoutId="here"
                    className="absolute inset-x-3.5 -bottom-px h-[3px] bg-primary lg:inset-x-4"
                    transition={{ type: "spring", stiffness: 520, damping: 42 }}
                  />
                )}
              </Link>
            );
          })}
        </nav>

        <button
          type="button"
          onClick={() => setSearching(true)}
          className="ml-auto hidden h-10 w-[clamp(240px,22vw,300px)] items-center gap-2 rounded-md border border-line bg-sheet pr-2 pl-3 text-ui text-mute transition-colors hover:border-mute lg:flex"
        >
          <SearchIcon className="size-[18px]" />
          <span className="truncate">Find a guest or room</span>
          <kbd className="ml-auto shrink-0 whitespace-nowrap rounded border border-line px-1.5 py-0.5 font-sans text-[0.75rem] leading-none">
            <CommandKey /> K
          </kbd>
        </button>
        <IconButton label="Find a guest or room" className="md:ml-auto lg:hidden" onClick={() => setSearching(true)}>
          <SearchIcon />
        </IconButton>

        <IconButton
          label={night ? "Switch to day" : "Switch to night"}
          className="lg:ml-2"
          onClick={(event) => switchLight(event.currentTarget)}
        >
          {night ? <SunIcon /> : <MoonIcon />}
        </IconButton>
        <Account />
      </div>
    </header>
  );
}

function BottomBar() {
  const path = usePathname();
  return (
    <nav
      aria-label="Main"
      className="fixed inset-x-0 bottom-0 z-40 grid grid-cols-4 border-t border-line bg-page pb-[env(safe-area-inset-bottom)] md:hidden"
    >
      {PAGES.map(({ href, label, icon: Icon }) => {
        const here = path.startsWith(href);
        return (
          <Link
            key={href}
            href={href}
            aria-current={here ? "page" : undefined}
            className={cx(
              "relative flex h-16 flex-col items-center justify-center gap-1 text-[0.75rem] font-semibold",
              here ? "text-ink" : "text-mute",
            )}
          >
            {here && (
              <motion.span
                layoutId="here-small"
                className="absolute -top-px h-[3px] w-14 bg-primary"
                transition={{ type: "spring", stiffness: 520, damping: 42 }}
              />
            )}
            <Icon className="size-[22px]" />
            {label}
          </Link>
        );
      })}
    </nav>
  );
}

function Account() {
  const reset = useDesk((s) => s.reset);
  const router = useRouter();
  const close = () => document.getElementById("account")?.hidePopover();
  const item = "flex h-11 w-full items-center rounded px-3 text-left text-ui font-medium hover:bg-hover md:h-10";
  return (
    <>
      <button
        type="button"
        popoverTarget="account"
        aria-label="RC, your account"
        className="ml-1 grid size-9 shrink-0 place-items-center rounded-full bg-primary text-note font-bold text-on-primary md:ml-2"
      >
        RC
      </button>
      <div
        id="account"
        popover="auto"
        className="fixed inset-auto top-[3.75rem] right-3 m-0 w-64 rounded-lg border border-line bg-raise p-1.5 text-ink shadow-[var(--lift)] md:top-[4.25rem] md:right-8"
      >
        <div className="px-3 pt-2.5 pb-3">
          <p className="font-semibold">Rita Camilleri</p>
          <p className="text-note text-mute">Front desk</p>
        </div>
        <div className="border-t border-line-soft pt-1.5">
          <button
            type="button"
            className={item}
            onClick={() => {
              close();
              reset();
            }}
          >
            Reset the demo
          </button>
          <button
            type="button"
            className={item}
            onClick={() => {
              close();
              router.push("/");
            }}
          >
            Sign out
          </button>
        </div>
      </div>
    </>
  );
}

export function Mark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 36" width="19" height="28" className={className} aria-hidden="true">
      <path d="M12 1.5c.7 0 1.3.3 1.8.9l8 9.2c.5.6.7 1.2.7 1.9v9c0 .7-.2 1.3-.7 1.9l-8 9.2a2.4 2.4 0 0 1-3.6 0l-8-9.2a2.9 2.9 0 0 1-.7-1.9v-9c0-.7.2-1.3.7-1.9l8-9.2c.5-.6 1.1-.9 1.8-.9Z" fill="var(--mark)" />
      <circle cx="12" cy="8.2" r="2.1" fill="var(--page)" />
      <path d="M15.8 17.2a4.3 4.3 0 1 0 .5 4.2h-3.6" fill="none" stroke="#f8f2e6" strokeWidth="2.3" />
    </svg>
  );
}

const noChange = () => () => {};
function CommandKey() {
  const mac = useSyncExternalStore(
    noChange,
    () => /mac|iphone|ipad/i.test(navigator.platform),
    () => false,
  );
  return mac ? "⌘" : "Ctrl";
}
