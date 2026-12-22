"use client";

import { useLayoutEffect, useRef, type CSSProperties } from "react";
import Link from "next/link";
import { loc, t } from "@/lib/i18n";
import { useLang } from "@/lib/use-lang";
import { asset, type Project } from "@/lib/projects";
import { LazyVideo } from "@/components/lazy-video";
import { cn } from "@/lib/utils";

// Places du bento, plein écran et sans trou : téléphone 2 colonnes qui défilent ; fenêtre en hauteur 7 colonnes × 6 rangées ;
// écran en largeur (variante « paysage », globals.css) 9 colonnes × 5 rangées, à la place écrite en dernier (rangée/colonne/…).
// Deux cases de large = film en largeur, deux de haut = téléphone.
const LARGE = "col-span-2", HAUT = "row-span-2", PETIT = "sm:col-span-2";
const PLACES: [nom: string, classes: string, paysage: string][] = [
  ["quatre-pieds-par-terre-boucle", "col-span-2 sm:col-span-3 sm:row-span-2", "1/1/span 2/span 3"],
  ["abracadabra-boucle", LARGE, "2/4/span 1/span 2"],
  ["montre-aiguilles-en-chaine", "sm:col-span-2 sm:row-span-2", "4/6/span 2/span 2"],
  ["robinet-chronometre-boucle", LARGE, "3/3/span 1/span 2"],
  ["ludilove", HAUT, "3/2/span 2/span 1"],
  ["cylinder-chair-boucle", PETIT, "1/9"],
  ["de-passager-a-equipier-boucle", HAUT, "3/1/span 2/span 1"],
  ["de-passager-a-equipier", HAUT, "2/9/span 2/span 1"],
  ["points-de-vue-boucle", LARGE, "4/3/span 2/span 3"],
  ["porte-cle-jeton-de-caddie-boucle", PETIT, "1/4/span 1/span 2"],
  ["kai", PETIT, "3/7/span 1/span 2"],
  ["cylinder-chair-gif", "col-span-2 row-span-2", "4/8/span 2/span 2"],
  ["collection-d-objets-liturgiques-gif", LARGE, "5/1/span 1/span 2"],
  ["le-choix-de-malo-gif", "col-span-2 sm:col-span-3 sm:row-span-2", "1/6/span 2/span 3"],
  ["open-mind-gif", LARGE, "3/5/span 1/span 2"],
];

// apps : l'écran entier, jamais recadré, le titre dessous (sur téléphone, pas de titre : l'écran est centré). Coins des téléphones arrondis comme sur la page du projet (video-player)
const TELEPHONE = "top-1/2 h-[calc(100%-3.5rem)] -translate-y-1/2 sm:top-4 sm:h-[min(100%-5.5rem,(100cqw-1rem)*2.1)] sm:translate-y-0 rounded-[16.5%/7.8%]";
const APPS: Record<string, { fond: string; ecran: string; ratio?: string }> = {
  ludilove: { fond: "bg-foreground/10", ecran: TELEPHONE, ratio: "620/1344" },
  "de-passager-a-equipier": { fond: "bg-foreground/10", ecran: TELEPHONE, ratio: "620/1312" },
  "points-de-vue-boucle": { fond: "bg-white", ecran: "top-2 h-[calc(100%-1rem)] w-[calc(100%-1rem)] object-contain sm:h-[calc(100%-3.25rem)]" },
};

// shortcut: un film ajouté plus tard arrive à la fin, en largeur ; lui donner sa place dans PLACES (et son extrait) quand il est là
const filmsDe = (projects: Project[]) => {
  const rang = (nom: string) => (PLACES.findIndex(([n]) => n === nom) + PLACES.length + 1) % (PLACES.length + 1);
  return projects
    .flatMap((p) => [p.video && { p, nom: p.slug }, p.boucle && { p, nom: `${p.slug}-boucle` }, rang(`${p.slug}-gif`) < PLACES.length && { p, nom: `${p.slug}-gif` }])
    .filter((f) => !!f)
    .sort((a, b) => rang(a.nom) - rang(b.nom));
};

// Toutes les vidéos en bento, ouvertes par le rond « vidéos » du plateau : des extraits muets (scripts/extraits-videos.mjs) ;
// un clic sur l'un d'eux ouvre son projet ; Échap ou × ferme.
export function ToutesLesVideos({ projects, onClose }: { projects: Project[]; onClose: () => void }) {
  const lang = useLang();
  const dialog = useRef<HTMLDialogElement>(null);
  // animations réduites : les images d'attente seulement
  const immobile = useRef(typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches);
  // layout : la fermeture passe avant le retrait de la page, sinon le focus n'est pas rendu
  useLayoutEffect(() => {
    const d = dialog.current;
    d?.showModal(); // le navigateur garde le clavier dans la fenêtre et rend le focus au rond à la fermeture
    return () => d?.close();
  }, []);

  return (
    <dialog
      ref={dialog}
      aria-label={t(lang, "toutes les vidéos")}
      data-lenis-prevent
      onCancel={(e) => { e.preventDefault(); onClose(); }}
      className="fixed inset-0 m-0 flex h-dvh max-h-none w-dvw max-w-none flex-col overflow-y-auto overscroll-contain bg-background text-foreground animate-in fade-in duration-500 motion-reduce:animate-none"
    >
      <h2 className="sr-only">{t(lang, "toutes les vidéos")}</h2>
      <button type="button" onClick={onClose} aria-label={t(lang, "fermer")} className="fixed right-4 top-4 z-10 grid size-10 place-content-center rounded-full bg-background/90 text-2xl font-light leading-none transition-colors hover:bg-foreground hover:text-background">
        ×
      </button>
      {/* les rangées se partagent la hauteur de l'écran ; écran très bas (téléphone couché) : 5,5rem au moins, et on défile */}
      <ul className="grid shrink-0 grid-flow-row-dense auto-rows-[calc(50vw*9/8)] grid-cols-2 gap-2 p-2 sm:min-h-full sm:auto-rows-[minmax(5.5rem,1fr)] sm:grid-cols-7 paysage:grid-cols-9">
        {filmsDe(projects).map(({ p, nom }, i) => {
          const [, classes = LARGE, paysage] = PLACES.find(([n]) => n === nom) ?? [];
          return (
            <li
              key={nom}
              className={cn("animate-in fade-in zoom-in-95 fill-mode-both duration-500 motion-reduce:animate-none paysage:[grid-area:var(--place)]", classes)}
              style={{ animationDelay: `${i * 35}ms`, "--place": paysage } as CSSProperties}
            >
              {/* replace : prend la place du bento dans l'historique, le retour depuis le projet ramène au plateau */}
              <Link
                href={loc(lang, `/projets/${p.slug}`)}
                replace
                prefetch={false}
                className={cn("group @container relative block size-full overflow-hidden rounded-[1.75rem] outline-offset-4", APPS[nom]?.fond ?? "bg-foreground/5")}
              >
                <LazyVideo
                  src={asset(`/videos/bento/${nom}.mp4`)}
                  poster={asset(`/videos/bento/${nom}.jpg`)}
                  pausedRef={immobile}
                  aria-hidden
                  tabIndex={-1}
                  style={{ aspectRatio: APPS[nom]?.ratio }}
                  className={cn(
                    "absolute transition-transform duration-700 ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none",
                    APPS[nom] ? cn("left-1/2 -translate-x-1/2 object-cover group-hover:scale-[1.02]", APPS[nom].ecran) : "inset-0 size-full object-cover group-hover:scale-105"
                  )}
                />
                {/* pas de titre visible sur téléphone (demande d'Augustin) ; il reste lu par les lecteurs d'écran */}
                <span className="max-sm:sr-only sm:absolute bottom-3 left-3 max-w-[calc(100%-1.5rem)] rounded-2xl bg-background/90 px-2.5 py-1 text-xs font-semibold leading-tight transition-colors group-hover:bg-foreground group-hover:text-background">
                  {p.title.split(" · ")[0]}
                </span>
              </Link>
            </li>
          );
        })}
      </ul>
    </dialog>
  );
}
