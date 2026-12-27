import type { Metadata } from "next";
import { ScannerClient } from "./ScannerClient";

export const metadata: Metadata = {
  title: "Scan my car · Zippy AI Scanner",
  description: "Pair the Zippy AI Scanner, a Bluetooth OBD2 scanner, to read your car's check engine codes, VIN and battery voltage, with plain-English explanations.",
};

export default function ScannerPage() {
  return <ScannerClient />;
}
