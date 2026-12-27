import type { Metadata, Viewport } from "next";
import { Nunito, Outfit } from "next/font/google";
import { NativeBridge } from "@/components/NativeBridge";
import { VisitTracker } from "@/components/VisitTracker";
import "./globals.css";
import "leaflet/dist/leaflet.css";

const outfit = Outfit({
  subsets: ["latin"],
  variable: "--font-display",
});

const nunito = Nunito({
  subsets: ["latin"],
  variable: "--font-body",
});

export const metadata: Metadata = {
  title: {
    default: "Zippy Mechanics™",
    template: "%s · Zippy Mechanics™",
  },
  openGraph: {
    title: "Zippy Mechanics™",
    siteName: "Zippy Mechanics™",
  },
  description: "Mobile mechanics who come to you anywhere in Illinois.",
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: "#0a0a0a",
  colorScheme: "dark",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body className={`${outfit.variable} ${nunito.variable}`}>
        <NativeBridge />
        <VisitTracker />
        {children}
      </body>
    </html>
  );
}
