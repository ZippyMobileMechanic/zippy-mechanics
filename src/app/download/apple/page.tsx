import type { Metadata } from "next";
import { AppleInstructions } from "@/components/DownloadApp";
import { DownloadPage } from "@/components/DownloadPage";

export const metadata: Metadata = {
  title: "Download for Apple",
  description: "Add Zippy Mobile Mechanic to your iPhone home screen.",
  alternates: { canonical: "/download/apple" },
};

export default function Page() {
  return (
    <DownloadPage title="Download for Apple" intro="Add Zippy Mobile Mechanic to your iPhone home screen.">
      <AppleInstructions />
    </DownloadPage>
  );
}
