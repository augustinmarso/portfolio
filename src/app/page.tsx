import type { Metadata } from "next";
import { AccueilPage } from "@/components/pages/accueil";
import { absolute } from "@/lib/site";

export const metadata: Metadata = {
  alternates: { canonical: absolute("/"), languages: { fr: absolute("/"), en: absolute("/en/") } },
};

export default function Home() {
  return <AccueilPage lang="fr" />;
}
