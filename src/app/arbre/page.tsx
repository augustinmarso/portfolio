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
    <main className="relative h-dvh overflow-hidden [&[data-vue=paysage]_header_.bg-background]:bg-transparent">
      <h1 className="sr-only">Projets d&apos;Augustin Marsollier, pendus à un arbre</h1>
      <TreeHang projects={projects} />
      <SiteHeader active={null} />
    </main>
  );
}
