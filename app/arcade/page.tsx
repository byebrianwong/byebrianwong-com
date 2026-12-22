import type { Metadata, Viewport } from "next";
import { redirect } from "next/navigation";
import Arcade from "@/components/Arcade";
import { DEFAULT_STYLE, VISIBLE_STYLES } from "@/lib/siteStyle";

export const metadata: Metadata = {
  title: "Brian Wong — The App Arcade",
  description:
    "A booster-pack arcade of apps built by Brian Wong. Rip open a pack and collect the cards.",
  openGraph: {
    title: "Brian Wong — The App Arcade",
    description: "Rip open a booster pack and collect the apps.",
    type: "website",
  },
};

export const viewport: Viewport = {
  themeColor: "#4c1d95",
};

export default function ArcadePage() {
  // While the arcade is hidden (lib/siteStyle.ts), old links to it open the home page. Browsers
  // carry the #/card/... part of a link across the redirect, so the village opens that card.
  if (!VISIBLE_STYLES.some((s) => s.id === "arcade")) redirect(DEFAULT_STYLE.path);
  return <Arcade />;
}
