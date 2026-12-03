import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";
import { Pacifico, Plus_Jakarta_Sans } from "next/font/google";
import { LocaleProvider } from "@/components/LocaleProvider";
import { appNameOf } from "@/lib/branding";
import { readDb } from "@/lib/db";
import "./globals.css";

const jakarta = Plus_Jakarta_Sans({
  variable: "--font-plus-jakarta",
  subsets: ["latin"],
});

const script = Pacifico({
  weight: "400",
  subsets: ["latin"],
  variable: "--font-script",
});

export function generateMetadata(): Metadata {
  const name = appNameOf(readDb().settings);
  return {
    title: `${name} — Discover Local. Live Better.`,
    description: `Find approved local businesses and services with ${name}.`,
    manifest: "/manifest.json",
  };
}

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  maximumScale: 1,
  themeColor: "#0B63CE",
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en" className={`${jakarta.variable} ${script.variable} h-full overflow-x-hidden antialiased`} suppressHydrationWarning>
      <body className="min-h-full overflow-x-hidden" suppressHydrationWarning>
        <LocaleProvider>{children}</LocaleProvider>
      </body>
    </html>
  );
}
