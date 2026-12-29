import type { Metadata } from "next";
import { DownloadChoices } from "@/components/DownloadApp";
import { DownloadPage } from "@/components/DownloadPage";

export const metadata: Metadata = {
  title: "Get the Zippy app",
  description: "Add Zippy Mobile Mechanic to your iPhone or Android home screen.",
  alternates: { canonical: "/download" },
};

export default function Page() {
  return (
    <DownloadPage title="Get the Zippy app" intro="Choose your phone to add Zippy to your home screen." back={false}>
      <DownloadChoices />
    </DownloadPage>
  );
}
