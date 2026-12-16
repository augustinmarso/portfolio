import type { Metadata } from "next";
import { absolute } from "@/lib/site";
import { PourquoiPage } from "@/components/pages/pourquoi";

export const metadata: Metadata = {
  title: "Why",
  description:
    "Augustin Marsollier's manifesto: energy materialism, degrowth of design and spiritual growth. Faith, the end of the industrial model, artificial intelligence and localism.",
  alternates: { canonical: absolute("/en/pourquoi/"), languages: { fr: absolute("/pourquoi/"), en: absolute("/en/pourquoi/") } },
  openGraph: { url: absolute("/en/pourquoi/"), title: "Why: Augustin Marsollier's manifesto", locale: "en_GB" },
};

export default function Page() {
  return <PourquoiPage lang="en" />;
}
