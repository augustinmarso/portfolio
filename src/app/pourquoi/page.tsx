import type { Metadata } from "next";
import { absolute } from "@/lib/site";
import { PourquoiPage } from "@/components/pages/pourquoi";

export const metadata: Metadata = {
  title: "Pourquoi",
  description:
    "Manifeste d'Augustin Marsollier : matérialisme énergétique, décroissance du design et croissance spirituelle. Foi, fin du modèle industriel, intelligence artificielle et localisme.",
  alternates: { canonical: absolute("/pourquoi/"), languages: { fr: absolute("/pourquoi/"), en: absolute("/en/pourquoi/") } },
  openGraph: { url: absolute("/pourquoi/"), title: "Pourquoi : manifeste d'Augustin Marsollier" },
};

export default function Page() {
  return <PourquoiPage lang="fr" />;
}
