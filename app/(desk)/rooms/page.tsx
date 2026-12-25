import type { Metadata } from "next";
import { RoomsPage } from "@/components/rooms/RoomsPage";

export const metadata: Metadata = { title: "Rooms" };

export default function Page() {
  return <RoomsPage />;
}
