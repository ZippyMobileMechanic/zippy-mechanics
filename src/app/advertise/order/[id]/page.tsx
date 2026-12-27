import type { Metadata } from "next";
import { AdOrderClient } from "./AdOrderClient";

export const metadata: Metadata = { title: "Your advertising order", robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

export default async function AdOrderPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <AdOrderClient orderId={id} />;
}
