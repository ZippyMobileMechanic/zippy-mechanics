import type { Metadata } from "next";
import { MerchOrderPay } from "@/components/MerchOrderPay";

export const metadata: Metadata = {
  title: "Pay for your merch order",
  robots: { index: false, follow: false },
};

export default async function MerchOrderPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <MerchOrderPay orderId={id} />;
}
