import type { Metadata } from "next";
import { AccueilPage } from "@/components/pages/accueil";
import { absolute, ogImage } from "@/lib/site";

const DESCRIPTION =
  "Portfolio of Augustin Marsollier, object and service designer, DSAA Product Design student at ENSAAMA (Paris): objects, games, furniture, services and prototypes.";

export const metadata: Metadata = {
  title: { absolute: "Portfolio Augustin Marsollier, object and service designer" },
  description: DESCRIPTION,
  alternates: { canonical: absolute("/en/"), languages: { fr: absolute("/"), en: absolute("/en/") } },
  openGraph: {
    type: "website",
    locale: "en_GB",
    url: absolute("/en/"),
    title: "Augustin Marsollier, object and service designer",
    description: DESCRIPTION,
    images: [{ url: ogImage(), width: 1200, height: 630, alt: "Augustin Marsollier's portfolio" }],
  },
};

export default function HomeEn() {
  return <AccueilPage lang="en" />;
}
