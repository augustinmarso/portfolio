"use client";

import { useLayoutEffect, useRef, type CSSProperties } from "react";
import Link from "next/link";
import { loc, t } from "@/lib/i18n";
import { useLang } from "@/lib/use-lang";
import { asset, type Project } from "@/lib/projects";
import { LazyVideo } from "@/components/lazy-video";
import { cn } from "@/lib/utils";

// Films du bento, chacun à son format d'origine, jamais coupé (demande d'Augustin) : largeur / hauteur, puis rang sur téléphone.
// Les cases d'une rangée grandissent selon leur format : même hauteur, et la rangée remplit la largeur. L'ordre fait les rangées.
const FILMS: [nom: string, format: number, telephone: number][] = [
  ["quatre-pieds-par-terre-boucle", 16 / 9, 1],
  ["open-mind-gif", 960 / 498, 13],
  ["montre-aiguilles-en-chaine", 1, 2],
  ["de-passager-a-equipier", 0.52, 5],
  ["points-de-vue-boucle", 16 / 9, 10],
  ["le-choix-de-malo-gif", 3 / 2, 11],
  ["cylinder-chair-gif", 1, 9],
  ["collection-d-objets-liturgiques-gif", 960 / 504, 12],
  ["kai", 960 / 474, 7],
  ["ludilove", 0.52, 4],
  ["de-passager-a-equipier-boucle", 9 / 16, 8],
  ["robinet-chronometre-boucle", 16 / 9, 6],
  ["abracadabra-boucle", 16 / 9, 3],
  ["cylinder-chair-boucle", 16 / 9, 14],
  ["porte-cle-jeton-de-caddie-boucle", 16 / 9, 15],
  ["les-mauvais-lundis-boucle", 9 / 16, 16],
];

// apps : le téléphone entier dans une case un peu plus large, le titre dessous. Coins arrondis comme sur la page du projet (video-player)
const APPS: Record<string, string> = { ludilove: "620/1344", "de-passager-a-equipier": "620/1312" };

// shortcut: un film ajouté plus tard arrive à la fin, en 16/9 ; lui donner sa ligne dans FILMS (et son extrait) quand il est là
const filmsDe = (projects: Project[]) => {
  const rang = (nom: string) => (FILMS.findIndex(([n]) => n === nom) + FILMS.length + 1) % (FILMS.length + 1);
  return projects
    .flatMap((p) => [p.video && { p, nom: p.slug }, p.boucle && { p, nom: `${p.slug}-boucle` }, rang(`${p.slug}-gif`) < FILMS.length && { p, nom: `${p.slug}-gif` }])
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
      <ul className="flex shrink-0 flex-wrap items-start gap-2 p-2">
        {filmsDe(projects).map(({ p, nom }, i) => {
          const [, format = 16 / 9, telephone = 99] = FILMS.find(([n]) => n === nom) ?? [];
          return (
            <li
              key={nom}
              className={cn("animate-in fade-in zoom-in-95 fill-mode-both duration-500 motion-reduce:animate-none min-w-0 basis-[calc(var(--format)*45vw)] max-sm:order-(--telephone) sm:basis-[calc(var(--format)*26vw)]", i === 0 && "sm:basis-full")}
              style={{ animationDelay: `${i * 35}ms`, aspectRatio: format, flexGrow: format, "--format": format, "--telephone": telephone } as CSSProperties}
            >
              {/* replace : prend la place du bento dans l'historique, le retour depuis le projet ramène au plateau */}
              <Link
                href={loc(lang, `/projets/${p.slug}`)}
                replace
                prefetch={false}
                className={cn("group @container relative block size-full overflow-hidden rounded-[1.75rem] outline-offset-4", APPS[nom] ? "bg-foreground/10" : "bg-foreground/5")}
              >
                <LazyVideo
                  src={asset(`/videos/bento/${nom}.mp4`)}
                  poster={asset(`/videos/bento/${nom}.jpg`)}
                  pausedRef={immobile}
                  aria-hidden
                  tabIndex={-1}
                  style={{ aspectRatio: APPS[nom] }}
                  className={cn(
                    "absolute transition-transform duration-700 ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none",
                    APPS[nom] ? "left-1/2 top-2 h-[min(100%-1rem,(100cqw-1rem)*2.1)] -translate-x-1/2 rounded-[16.5%/7.8%] object-cover group-hover:scale-[1.02] sm:h-[calc(100%-3.25rem)]" : "inset-0 size-full object-cover group-hover:scale-105"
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
