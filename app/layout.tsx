import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";
import { Curtain } from "@/components/Curtain";
import { LIGHT_SCRIPT } from "@/lib/light-script";
import "./globals.css";

// Vercel sets this to the live address, so link previews find their picture.
const HOST = process.env.VERCEL_PROJECT_PRODUCTION_URL;

export const metadata: Metadata = {
  metadataBase: new URL(HOST ? `https://${HOST}` : "http://localhost:3000"),
  title: { default: "Hotel Grigal front desk", template: "%s | Hotel Grigal front desk" },
  description:
    "A booking dashboard for a 28-room hotel. Hand out keys, move bookings on a calendar, and see every room on a floor plan.",
  authors: [{ name: "Muhammad Aawaiz Ijaz" }],
  openGraph: {
    title: "Hotel Grigal front desk",
    description: "A booking dashboard built around the key board behind a hotel desk.",
    type: "website",
    images: [{ url: "/og.jpg", width: 1200, height: 630, alt: "The key board of Hotel Grigal, with today's arrivals beside it" }],
  },
  twitter: { card: "summary_large_image", images: ["/og.jpg"] },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#e7edef" },
    { media: "(prefers-color-scheme: dark)", color: "#0e1e26" },
  ],
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en" data-desk="day" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: LIGHT_SCRIPT }} />
      </head>
      <body>
        {children}
        <Curtain />
      </body>
    </html>
  );
}
