"use client";

import { useLayoutEffect, useRef, type CSSProperties } from "react";
import Link from "next/link";
import { loc, t } from "@/lib/i18n";
import { useLang } from "@/lib/use-lang";
import { asset, type Project } from "@/lib/projects";
import { LazyVideo } from "@/components/lazy-video";
import { cn } from "@/lib/utils";

// Places du bento, dans l'ordre : sur ordinateur 7 colonnes × 6 rangées (les 4 premières tiennent dans l'écran), sur téléphone 2 colonnes, sans trou.
// Une case fait environ 8:9 : deux de large = film en largeur, deux de haut = téléphone.
const LARGE = "col-span-2", HAUT = "row-span-2", PETIT = "sm:col-span-2";
const PLACES: [string, string][] = [
  ["quatre-pieds-par-terre-boucle", "col-span-2 sm:col-span-3 sm:row-span-2"],
  ["abracadabra-boucle", LARGE],
  ["montre-aiguilles-en-chaine", "sm:col-span-2 sm:row-span-2"],
  ["robinet-chronometre-boucle", LARGE],
  ["ludilove", HAUT],
  ["cylinder-chair-boucle", PETIT],
  ["de-passager-a-equipier-boucle", HAUT],
  ["de-passager-a-equipier", HAUT],
  ["points-de-vue-boucle", LARGE],
  ["porte-cle-jeton-de-caddie-boucle", PETIT],
  ["kai", PETIT],
  ["cylinder-chair-gif", "col-span-2 row-span-2"],
  ["collection-d-objets-liturgiques-gif", LARGE],
  ["le-choix-de-malo-gif", "col-span-2 sm:col-span-3 sm:row-span-2"],
  ["open-mind-gif", LARGE],
];

// apps : l'écran entier, jamais recadré, le titre dessous (sur téléphone, pas de titre : l'écran est centré). Coins des téléphones arrondis comme sur la page du projet (video-player)
const TELEPHONE = "top-1/2 h-[calc(100%-3.5rem)] -translate-y-1/2 sm:top-4 sm:h-[calc(100%-5.5rem)] sm:translate-y-0 rounded-[16.5%/7.8%]";
const APPS: Record<string, { fond: string; ecran: string; ratio: string }> = {
  ludilove: { fond: "bg-foreground/10", ecran: TELEPHONE, ratio: "620/1344" },
  "de-passager-a-equipier": { fond: "bg-foreground/10", ecran: TELEPHONE, ratio: "620/1312" },
  "points-de-vue-boucle": { fond: "bg-white", ecran: "top-1/2 h-[calc(100%-1.5rem)] -translate-y-1/2 sm:top-2 sm:h-[calc(100%-3.25rem)] sm:translate-y-0", ratio: "16/9" },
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
      <div className="sticky top-0 z-10 flex shrink-0 items-center justify-between bg-background px-4 py-3 sm:px-6">
        <h2 className="font-mono text-[11px] uppercase tracking-[0.12em] text-muted-foreground">{t(lang, "toutes les vidéos")}</h2>
        <button type="button" onClick={onClose} aria-label={t(lang, "fermer")} className="grid size-10 place-content-center rounded-full text-2xl font-light leading-none text-muted-foreground transition-colors hover:text-foreground">
          ×
        </button>
      </div>
      {/* sur ordinateur, les quatre premières rangées tiennent dans l'écran : sa largeur suit la hauteur libre (7 cases de 8 sur 4 cases de 9) */}
      <div className="mx-auto my-auto w-full shrink-0 px-4 pb-6 [container-type:inline-size] sm:max-w-[max(40rem,calc((100dvh-6rem)*14/9))] sm:px-6">
        <ul className="grid grid-flow-row-dense auto-rows-[calc(100cqw/2*9/8)] grid-cols-2 gap-2.5 sm:auto-rows-[calc(100cqw/7*9/8)] sm:grid-cols-7 sm:gap-3">
          {filmsDe(projects).map(({ p, nom }, i) => (
            <li
              key={nom}
              className={cn("animate-in fade-in zoom-in-95 fill-mode-both duration-500 motion-reduce:animate-none", PLACES.find(([n]) => n === nom)?.[1] ?? LARGE)}
              style={{ animationDelay: `${i * 35}ms` } as CSSProperties}
            >
              {/* replace : prend la place du bento dans l'historique, le retour depuis le projet ramène au plateau */}
              <Link
                href={loc(lang, `/projets/${p.slug}`)}
                replace
                prefetch={false}
                className={cn("group relative block size-full overflow-hidden rounded-[1.75rem] outline-offset-4", APPS[nom]?.fond ?? "bg-foreground/5")}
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
                  {p.title}
                </span>
              </Link>
            </li>
          ))}
        </ul>
      </div>
    </dialog>
  );
}
