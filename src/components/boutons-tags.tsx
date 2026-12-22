"use client";

import type { Project } from "@/lib/projects";
import { t as tl, type Lang } from "@/lib/i18n";
import { cn } from "@/lib/utils";

// tags du plateau et de la grille du dinosaure, choisis par Augustin, rangés de la catégorie la plus fournie à la moins fournie
const TAGS = ["jeu", "nature", "rituel", "mobilier", "service"];
// un projet peut être dans plusieurs
const NOM_TAG: Record<string, string> = { jeu: "jeux" };
export const tagsDe = (projects: Project[]) => {
  const n = new Map<string, number>();
  projects.forEach((p) => p.text?.themes.forEach((t) => n.set(t, (n.get(t) ?? 0) + 1)));
  // « jeux » toujours en premier (demande d'Augustin), puis du plus fourni au moins fourni
  return [...n].filter(([t]) => TAGS.includes(t)).sort((a, b) => +(b[0] === "jeu") - +(a[0] === "jeu") || b[1] - a[1] || a[0].localeCompare(b[0], "fr")).map(([t]) => t);
};

// Un clic met la catégorie en avant, un second clic l'enlève.
// sansCadre : la catégorie choisie passe en noir au lieu d'être encadrée de bleu (vue dinosaure) ; actifs : catégories à foncer aussi.
export function BoutonsTags({ tags, tag, onChange, lang, sansCadre, actifs, className }: {
  tags: string[]; tag: string | null; onChange: (t: string | null) => void; lang: Lang; sansCadre?: boolean; actifs?: string[]; className?: string;
}) {
  return tags.map((t) => (
    <button
      key={t}
      type="button"
      aria-pressed={tag === t}
      onClick={() => onChange(tag === t ? null : t)}
      className={cn(
        "transition-colors",
        // plateau : style des étiquettes « réf. · n° » des pages projet ; halo couleur du fond, lisible même sur un rond. Sans cadre : la Scoutie du site
        sansCadre ? "text-sm" : "border px-1.5 py-0.5 font-mono text-[11px] uppercase leading-4 tracking-[0.12em] [text-shadow:0_0_3px_var(--background),0_0_6px_var(--background),0_0_10px_var(--background)]",
        tag === t
          ? sansCadre ? "text-foreground" : "border-[#615d93] text-[#615d93]" // tag choisi : encadré bleu (celui du thème ostensoir)
          : cn("border-transparent hover:text-foreground", actifs?.includes(t) ? "text-foreground" : "text-muted-foreground"),
        className
      )}
    >
      {tl(lang, NOM_TAG[t] ?? t)}
    </button>
  ));
}
