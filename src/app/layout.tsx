import type { Metadata } from "next";
import type { ReactNode } from "react";
import "./globals.css";

export const metadata: Metadata = {
  title: {
    default: "ChaloGhoomne | Visa & Travel Concierge CRM",
    template: "%s · ChaloGhoomne CRM",
  },
  description:
    "Express visas & curated tours tracked in real time. Dubai 3-4 day SLA, 48h correction shield, AI concierge — built for travel agents by ChaloGhoomne, Shahpur Jat, New Delhi.",
  icons: { icon: "/favicon.svg" },
  openGraph: {
    title: "ChaloGhoomne | Visa & Travel Concierge CRM",
    description:
      "Express visas & curated tours tracked in real time. Built for travel agents in New Delhi.",
    type: "website",
    locale: "en_IN",
    siteName: "ChaloGhoomne",
  },
  robots: { index: true, follow: true },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: ReactNode;
}>) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body className="fy-root min-h-[100dvh] bg-background font-sans text-foreground antialiased selection:bg-[var(--fy-200)] selection:text-[var(--fy-950)]">
        {children}
      </body>
    </html>
  );
}
