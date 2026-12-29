import type { Metadata } from "next";
import { AndroidInstructions } from "@/components/DownloadApp";
import { DownloadPage } from "@/components/DownloadPage";

export const metadata: Metadata = {
  title: "Download for Android",
  description: "Install Zippy Mobile Mechanic on your Android home screen.",
  alternates: { canonical: "/download/android" },
};

export default function Page() {
  return (
    <DownloadPage title="Download for Android" intro="Install Zippy Mobile Mechanic on your Android home screen.">
      <AndroidInstructions />
    </DownloadPage>
  );
}
