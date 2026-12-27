import type { Metadata } from "next";
import { StoreClient } from "@/components/StoreClient";

export const metadata: Metadata = {
  title: "Merch Store",
  description: "Zippy Mobile Mechanics team gear: tees, polos, hoodies, jackets, hats and stickers.",
};

export default function StorePage() {
  return <StoreClient />;
}
