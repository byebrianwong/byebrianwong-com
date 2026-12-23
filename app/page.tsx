import type { Metadata, Viewport } from "next";
import WinterVillage from "@/components/winter/WinterVillage";

export const metadata: Metadata = {
  title: "Brian Wong · Winter Village",
  description:
    "A pop-up book of a winter village, where every building is an app or game built by Brian Wong. Look around, then open one.",
  openGraph: {
    title: "Brian Wong · Winter Village",
    description: "A pop-up book of apps and games. Look around, then open one.",
    type: "website",
  },
};

export const viewport: Viewport = {
  themeColor: "#1b524e",
};

export default function Home() {
  return <WinterVillage />;
}
