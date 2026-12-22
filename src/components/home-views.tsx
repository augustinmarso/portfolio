"use client";

import { useEffect, useMemo, useState } from "react";
import { createPortal } from "react-dom";
import dynamic from "next/dynamic";
import { InfiniteCanvas, type PeopleMode } from "@/components/infinite-canvas";
import { PeopleSwitch } from "@/components/people-switch";
import { cn } from "@/lib/utils";
import { t as tl } from "@/lib/i18n";
import { useLang } from "@/lib/use-lang";
import { YearRange } from "@/components/year-range";

// Arborescence chargée seulement quand on l'ouvre (le canvas s'affiche seul au départ).
const MindMap = dynamic(() => import("@/components/mind-map").then((m) => m.MindMap), { ssr: false });
const Dinosaure = dynamic(() => import("@/components/dinosaure").then((m) => m.Dinosaure), { ssr: false });
import type { Project } from "@/lib/projects";
import { Cercle } from "@/components/cercle";
import { Plateau } from "@/components/plateau";
import { aujourdhui, versVue, vueDuJour, type Accueil } from "@/lib/accueil";

// tags du plateau, choisis par Augustin, rangés de la catégorie la plus fournie à la moins fournie
const TAGS = ["jeu", "nature", "rituel", "mobilier", "service"];
// un projet peut être dans plusieurs
const NOM_TAG: Record<string, string> = { jeu: "jeux" };
const tagsDe = (projects: Project[]) => {
  const n = new Map<string, number>();
  projects.forEach((p) => p.text?.themes.forEach((t) => n.set(t, (n.get(t) ?? 0) + 1)));
  // « jeux » toujours en premier (demande d'Augustin), puis du plus fourni au moins fourni
  return [...n].filter(([t]) => TAGS.includes(t)).sort((a, b) => +(b[0] === "jeu") - +(a[0] === "jeu") || b[1] - a[1] || a[0].localeCompare(b[0], "fr")).map(([t]) => t);
};

type View = "canvas" | "arborescence" | "cercle" | "plateau" | "dinosaure";

// Une seule vue d'index sur l'accueil : celle choisie dans l'éditeur en ligne (accueil, avec ses périodes,
// relue à la date du visiteur), sans bouton pour en changer (demande d'Augustin). L'arborescence des thèmes
// ne s'ouvre que par les liens des thèmes (/?vue=arborescence) ; un bouton y ramène à la vue choisie.
export function HomeViews({ projects, initial, accueil }: { projects: Project[]; initial: View; accueil?: Accueil }) {
  const lang = useLang();
  const [view, setView] = useState<View>(initial);
  // Vignettes en paire : objet seul (par défaut) ou avec les personnes ; le survol montre l'autre.
  const [people, setPeople] = useState<PeopleMode>(false);
  const [tag, setTag] = useState<string | null>(null); // plateau : catégorie mise en avant
  const tags = useMemo(() => tagsDe(projects), [projects]);
  // clic sur le nom en haut : le plateau repart au hasard, sans tag choisi
  useEffect(() => {
    const enleve = (e: MouseEvent) => (e.target as Element).closest?.("[data-melange]") && setTag(null);
    document.addEventListener("click", enleve);
    return () => document.removeEventListener("click", enleve);
  }, []);
  // case de l'en-tête, entre le nom et le menu, où vont les tags (elle n'existe qu'après le premier affichage)
  const [milieu, setMilieu] = useState<HTMLElement | null>(null);
  useEffect(() => {
    const r = requestAnimationFrame(() => setMilieu(document.getElementById("barre-milieu")));
    return () => cancelAnimationFrame(r);
  }, []);
  // ?vue=arborescence (liens des thèmes) ouvre directement l'arborescence, ?vue=dinosaure le jeu. Lu après l'hydratation :
  // la page est exportée en statique, l'adresse n'est connue que dans le navigateur.
  useEffect(() => {
    const v = new URLSearchParams(window.location.search).get("vue");
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setView(v === "arborescence" || v === "dinosaure" ? v : versVue(vueDuJour(accueil, aujourdhui())));
  }, [accueil]);

  // Période choisie sur la ligne des années (toutes au départ).
  const years = useMemo(
    () => [...new Set(projects.map((p) => Number(p.text?.year)).filter(Boolean))].sort((a, b) => a - b),
    [projects]
  );
  const [range, setRange] = useState<[number, number]>([years[0], years[years.length - 1]]);
  // projet sans année : toujours affiché
  const inRange = (p: Project) => !p.text?.year || (Number(p.text.year) >= range[0] && Number(p.text.year) <= range[1]);
  // Le canvas garde sa mise en page : les projets hors période s'effacent sur place (CSS).
  // L'arborescence se recompose avec les seuls projets retenus.
  const hiddenYears = years.filter((y) => y < range[0] || y > range[1]);
  const hideCss = hiddenYears.length
    ? hiddenYears.map((y) => `.canvas-card[data-year="${y}"]`).join(",") +
      "{pointer-events:none}" +
      hiddenYears.map((y) => `.canvas-card[data-year="${y}"]>*`).join(",") +
      "{opacity:0;filter:blur(6px)}"
    : "";
  const mapProjects = useMemo(() => projects.filter(inRange), [projects, range]); // eslint-disable-line react-hooks/exhaustive-deps

  // Retour à la vue choisie : on retire aussi ?vue=arborescence de l'adresse.
  const backToCanvas = () => {
    setView(versVue(vueDuJour(accueil, aujourdhui())));
    window.history.replaceState(null, "", window.location.pathname);
  };

  return (
    <>
      {hideCss && <style>{hideCss}</style>}
      {view === "canvas" ? (
        <InfiniteCanvas projects={projects} people={people} />
      ) : view === "cercle" ? (
        // Cercle : les couvertures en anneau, le texte du site au milieu
        <Cercle projects={mapProjects} people={people} className="fixed bottom-24 left-4 right-16 top-16 sm:bottom-16 sm:left-6 sm:right-24" />
      ) : view === "plateau" ? (
        <Plateau projects={mapProjects} people={people} tag={tag} className="fixed bottom-0 left-10 right-4 top-12 sm:left-2 sm:right-14 sm:top-[52px]" />
      ) : view === "dinosaure" ? (
        // le jeu de Chrome, puis tous les projets en fil quand on descend
        <Dinosaure projects={mapProjects} people={people} />
      ) : (
        <div className="fixed bottom-24 left-4 right-16 top-16 sm:bottom-16 sm:left-6 sm:right-24">
          <MindMap projects={mapProjects} className="h-full" />
        </div>
      )}

      {/* plateau, sur ordinateur, dans la bande du haut : les catégories principales ; un clic met leurs ronds en avant, un second clic les remet tous pareils */}
      {view === "plateau" && milieu && createPortal(
        <div className="hidden min-w-0 items-center gap-1 overflow-x-auto whitespace-nowrap [scrollbar-width:none] sm:flex max-xl:[mask-image:linear-gradient(to_right,black_82%,transparent)] max-xl:pr-6">
          {tags.map((t) => (
            <button
              key={t}
              type="button"
              aria-pressed={tag === t}
              onClick={() => setTag((v) => (v === t ? null : t))}
              className={cn(
                "border px-1.5 py-0.5 font-mono text-[11px] uppercase leading-4 tracking-[0.12em] transition-colors [text-shadow:0_0_3px_var(--background),0_0_6px_var(--background),0_0_10px_var(--background)]", // style des étiquettes « réf. · n° » des pages projet ; halo couleur du fond : lisible même sur un rond
                tag === t ? "border-[#615d93] text-[#615d93]" : "border-transparent text-muted-foreground hover:text-foreground" // tag choisi : encadré bleu (celui du thème ostensoir)
              )}
            >
              {tl(lang, NOM_TAG[t] ?? t)}
            </button>
          ))}
        </div>
      , milieu)}

      {/* dinosaure sur téléphone : le bord droit est pris par les titres du fil */}
      {years.length > 1 && (
        <div className={view === "dinosaure" ? "hidden sm:block" : undefined}>
          <YearRange years={years} value={range} onChange={setRange} />
        </div>
      )}

      {/* Barre du bas, sans bande blanche (demande d'Augustin) : le message à gauche ;
          téléphone : boutons « personne / les gens » à droite. */}
      <div data-barre-bas className="pointer-events-none fixed inset-x-0 bottom-0 z-30 flex items-center justify-between gap-3 px-4 pb-[max(env(safe-area-inset-bottom),0.75rem)] pt-2 text-[clamp(12px,3.3vw,15px)] font-semibold sm:px-6 sm:pb-3 sm:text-base">
        <div className="pointer-events-none flex min-w-0 items-center gap-3">
        {/* le petit logo Figma, gris très pâle (demande d'Augustin) ; le trait couleur du fond sépare ses cinq formes */}
        <svg aria-hidden viewBox="0 0 16 24" className="h-4 shrink-0 fill-foreground stroke-background opacity-15" strokeWidth={1}>
          <path d="M8 0H4a4 4 0 0 0 0 8h4z" />
          <path d="M8 0h4a4 4 0 0 1 0 8H8z" />
          <path d="M8 8H4a4 4 0 0 0 0 8h4z" />
          <circle cx="12" cy="12" r="4" />
          <path d="M8 16H4a4 4 0 1 0 4 4z" />
        </svg>
        <p className={view === "plateau" ? "text-sm text-muted-foreground" : "hidden text-sm text-muted-foreground sm:block"}>
          {view === "canvas"
            ? tl(lang, "glisser pour explorer, cliquer pour ouvrir")
            : view === "cercle"
            ? tl(lang, "survoler une image pour son titre, cliquer pour ouvrir")
            : view === "dinosaure"
            ? tl(lang, "espace pour sauter, descendre pour voir tous les projets")
            : view === "plateau"
            ? <span className="sm:hidden">{tl(lang, "tire un rond d'un côté : il pousse les autres")}</span> // sur ordinateur, le mode d'emploi est dans deux cases vides de la grille
            : tl(lang, "cliquer un thème pour l'ouvrir, un projet pour le voir")}
        </p>
        </div>
        <div className="pointer-events-auto flex min-w-0 flex-1 items-center justify-end gap-2 sm:flex-none sm:gap-8">
          {view === "arborescence" ? (
            <button type="button" onClick={backToCanvas} className="text-muted-foreground hover:text-foreground">
              ← {tl(lang, "retour à l'index")}
            </button>
          ) : (
            <>
              <PeopleSwitch people={people} onChange={setPeople} />
            </>
          )}
        </div>
      </div>
    </>
  );
}
