import type { Metadata } from "next";
import { SiteHeader } from "@/components/site-header";
import { ArbrePaysage } from "@/components/arbre-paysage";
import { projects } from "@/lib/projects";
import { absolute } from "@/lib/site";

export const metadata: Metadata = {
  title: "Paysage",
  description: "Les projets d'Augustin Marsollier rangés par catégorie, dans un paysage dessiné.",
  alternates: { canonical: absolute("/arbre/paysage/") },
  openGraph: { url: absolute("/arbre/paysage/"), title: "Paysage · Augustin Marsollier" },
};

export default function PaysagePage() {
  return (
    // sur le ciel bleu, l'en-tête est transparent et blanc
    <main className="relative h-dvh overflow-hidden [&_header]:text-white [&_header]:[--background:transparent] [&_header]:[--foreground:#fff] [&_header]:[--muted-foreground:rgb(255_255_255/0.72)]">
      <h1 className="sr-only">Projets d&apos;Augustin Marsollier, par catégorie</h1>
      <ArbrePaysage projects={projects} />
      <SiteHeader active={null} />
    </main>
  );
}
