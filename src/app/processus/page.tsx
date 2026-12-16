import type { Metadata } from "next";
import { absolute } from "@/lib/site";
import { ProcessusPage } from "@/components/pages/processus";

export const metadata: Metadata = {
  title: "Processus",
  description:
    "Processus de design d'Augustin Marsollier : observer, chercher, maquetter, prototyper et transmettre, racontés étape par étape.",
  alternates: { canonical: absolute("/processus/"), languages: { fr: absolute("/processus/"), en: absolute("/en/processus/") } },
  openGraph: { url: absolute("/processus/"), title: "Processus · Augustin Marsollier" },
};

export default function Page() {
  return <ProcessusPage lang="fr" />;
}
