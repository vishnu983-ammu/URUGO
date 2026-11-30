import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";
import { Pacifico, Plus_Jakarta_Sans } from "next/font/google";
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

export const metadata: Metadata = {
  title: "Alappuzha — Discover Local. Live Better.",
  description: "Find approved local businesses and services in Alappuzha, Kerala.",
  manifest: "/manifest.json",
};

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
        {children}
      </body>
    </html>
  );
}
