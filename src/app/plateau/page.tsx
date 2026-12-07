import type { Metadata } from "next";
import { HomeDecor } from "@/components/home-decor";
import { HomeViews } from "@/components/home-views";
import { SiteHeader } from "@/components/site-header";
import { projects } from "@/lib/projects";
import { absolute } from "@/lib/site";

export const metadata: Metadata = {
  title: "Plateau",
  description: "Les projets d'Augustin Marsollier en pastilles rondes sur un plateau de jeu : un clic déplace une pastille d'une case.",
  alternates: { canonical: absolute("/plateau/") },
  openGraph: { url: absolute("/plateau/"), title: "Plateau · Augustin Marsollier" },
};

export default function PlateauPage() {
  // Même page que l'index, ouverte sur la vue plateau : décor, ligne des années, personne / les gens.
  return (
    <main className="relative h-dvh overflow-hidden" data-lenis-prevent>
      <h1 className="sr-only">Projets d&apos;Augustin Marsollier, en pastilles sur un plateau de jeu</h1>
      <HomeDecor />
      <HomeViews projects={projects} initial="plateau" />
      <SiteHeader active={null} />
    </main>
  );
}
