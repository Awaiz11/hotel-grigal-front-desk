import type { Metadata } from "next";
import Link from "next/link";
import { KeyTag } from "@/components/KeyTag";

export const metadata: Metadata = { title: "No such page" };

export default function NotFound() {
  return (
    <main className="mx-auto flex min-h-dvh max-w-[620px] flex-col items-start justify-center px-5 py-16">
      <KeyTag number="404" tone="closed" size={92} />
      <h1 className="display mt-8 text-[clamp(2.5rem,7vw,4rem)] leading-[0.98]">There is nothing behind this door.</h1>
      <p className="mt-4 text-name text-mute">
        The address may have a typing mistake, or the page has moved. The key board is a good place to start again.
      </p>
      <Link
        href="/today"
        className="mt-8 inline-flex h-11 items-center rounded-md bg-primary px-5 font-semibold text-on-primary hover:bg-primary-hover"
      >
        Go to the key board
      </Link>
    </main>
  );
}
