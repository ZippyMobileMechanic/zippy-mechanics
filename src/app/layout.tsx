import type { Metadata, Viewport } from "next";
import { Nunito, Outfit } from "next/font/google";
import { NativeBridge } from "@/components/NativeBridge";
import { VisitTracker } from "@/components/VisitTracker";
import { ZippyChatWidget } from "@/components/ZippyChatWidget";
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
  verification: {
    google: "SSt7F2CPs_c2IiYtJ8bf4neNmPSZpWO02mWbq4jaK9E",
  },
  other: {
    "impact-site-verification": "272be853-4748-4517-9d19-4c73ab2cf3aa",
  },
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
      <head>
        {/* Impact.com (AutoZone affiliate) site verification */}
        {/* eslint-disable-next-line @next/next/no-head-element */}
        <meta name="impact-site-verification" {...({ value: "272be853-4748-4517-9d19-4c73ab2cf3aa" } as Record<string, string>)} />
      </head>
      <body className={`${outfit.variable} ${nunito.variable}`}>
        <NativeBridge />
        <VisitTracker />
        <ZippyChatWidget />
        {children}
      </body>
    </html>
  );
}
