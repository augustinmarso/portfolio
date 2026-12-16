import type { Metadata } from "next";
import { absolute } from "@/lib/site";
import { CvPage } from "@/components/pages/cv";

export const metadata: Metadata = {
  title: "CV",
  description: "CV d'Augustin Marsollier : DSAA Design Produit et DN MADE Objet/Service à l'ENSAAMA, stages, engagements et compétences (Rhino, Blender, prototypage).",
  alternates: { canonical: absolute("/cv/"), languages: { fr: absolute("/cv/"), en: absolute("/en/cv/") } },
  openGraph: { url: absolute("/cv/"), title: "CV · Augustin Marsollier" },
};

export default function Page() {
  return <CvPage lang="fr" />;
}
