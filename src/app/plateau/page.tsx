import type { Metadata } from "next";
import Link from "next/link";
import { Plateau } from "@/components/plateau";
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
  return (
    <main className="relative h-dvh overflow-hidden">
      <h1 className="sr-only">Projets d&apos;Augustin Marsollier, en pastilles sur un plateau de jeu</h1>
      <Plateau projects={projects} className="fixed bottom-20 left-4 right-4 top-16 sm:bottom-16 sm:left-6 sm:right-6" />
      <SiteHeader active={null} />
      <div className="fixed inset-x-0 bottom-0 z-10 flex items-center justify-between gap-3 bg-background px-4 pb-[max(env(safe-area-inset-bottom),0.75rem)] pt-2 text-[clamp(12px,3.3vw,15px)] font-semibold sm:px-6 sm:pb-3 sm:text-base">
        <p className="pointer-events-none text-xs text-muted-foreground sm:text-sm">cliquer une pastille : elle avance d&apos;une case, puis le projet s&apos;ouvre</p>
        <Link href="/" className="shrink-0 text-muted-foreground hover:text-foreground">
          ← retour à l&apos;index
        </Link>
      </div>
    </main>
  );
}
