import type { Metadata } from "next";
import { SiteHeader } from "@/components/site-header";
import { TreeHang } from "@/components/tree-hang";
import { projects } from "@/lib/projects";
import { absolute } from "@/lib/site";

export const metadata: Metadata = {
  title: "Arbre",
  description: "Les projets d'Augustin Marsollier pendus aux branches d'un arbre au vent.",
  alternates: { canonical: absolute("/arbre/") },
  openGraph: { url: absolute("/arbre/"), title: "Arbre · Augustin Marsollier" },
};

export default function ArbrePage() {
  return (
    <main className="relative h-dvh overflow-hidden [&[data-vue=paysage]_header]:[--background:transparent] [&[data-vue=paysage]_header]:[--foreground:#fff] [&[data-vue=paysage]_header]:[--muted-foreground:rgb(255_255_255/0.72)] [&[data-vue=paysage]_header]:text-white">
      {/* sur le ciel bleu du paysage, l'en-tête devient transparent et blanc */}
      <h1 className="sr-only">Projets d&apos;Augustin Marsollier, pendus à un arbre</h1>
      <TreeHang projects={projects} />
      <SiteHeader active={null} />
    </main>
  );
}
