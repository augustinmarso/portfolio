"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { flushSync } from "react-dom";
import { pageCv } from "@/lib/pages";
import { asset, type Project } from "@/lib/projects";
import { BoutonsTags, tagsDe } from "@/components/boutons-tags";
import { loc, t, type Lang } from "@/lib/i18n";
import { cn } from "@/lib/utils";
// une photo du projet recoupée autour de son point intéressant (scripts/centrer-accueil.py) : centre.webp, large, et tel.webp, en hauteur
import pleinePage from "@/data/pleine-page.json";

// Le projet ouvert est noté dans l'entrée de l'historique : au retour (navigateur, ou flèche de l'en-tête), le damier se remet dessus.
const note = (slug: string) => history.replaceState({ ...history.state, carre: slug }, "");

// dans un carré, la photo en hauteur montre mieux ces objets que la photo large
const EN_HAUTEUR = new Set(["le-jeu-de-la-grenouille", "echappee", "quatre-pieds-par-terre"]);
const photo = (p: Project, mini?: boolean) => {
  if (!(p.slug in pleinePage)) return p.cover.src;
  const haut = EN_HAUTEUR.has(p.slug);
  return asset(`/projects/${p.slug}/${mini ? (haut ? "tel-mini" : "plein-mini") : haut ? "tel" : "centre"}.webp`);
};

const ETIQUETTE = "font-mono text-[11px] uppercase leading-4 tracking-[0.06em]"; // les petits textes, comme sur une plaque de machine

// Le créneau : [instant, position], en côtés de carré. La photo recule un peu, démarre, dépasse la case du titre en la longeant, puis s'y gare en marche arrière.
const AVANCE = [[0, 0], [0.13, -0.05], [0.56, 1.1], [0.62, 1.1], [0.9, 0.985], [1, 1]];
const ECART = [[0, 0], [0.16, 0], [0.46, -0.24], [0.6, -0.24], [0.9, 0], [1, 0]];
const DUREE = 1700, RETARD = 0.13; // ms ; l'arrière suit l'avant avec ce retard : c'est ce qui étire et tord l'image
const place = (cles: number[][], x: number) => {
  const i = Math.max(1, cles.findIndex(([a]) => x <= a)), [a, va] = cles[i - 1], [b, vb] = cles[i];
  const k = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return va + (vb - va) * k * k * (3 - 2 * k);
};

// Dessine la manœuvre dans un canevas posé par-dessus la rangée : la photo est découpée en fines colonnes, chacune à sa place sur le trajet. Rend le canevas, à retirer ensuite.
function gare(img: HTMLImageElement, rangee: HTMLElement, sens: 1 | -1, depart: number): Promise<HTMLCanvasElement> {
  const c = rangee.clientHeight, marge = Math.ceil(c * 0.3), dpr = Math.min(2, devicePixelRatio);
  const toile = document.createElement("canvas");
  const l = 2 * c + 2 * marge, h = c + 2 * marge;
  toile.width = Math.round(l * dpr); toile.height = Math.round(h * dpr);
  Object.assign(toile.style, { position: "absolute", left: `${-marge}px`, top: `${-marge}px`, width: `${l}px`, height: `${h}px`, maxWidth: "none", pointerEvents: "none", zIndex: "2" });
  const g = toile.getContext("2d")!;
  // la photo, recadrée en carré comme à l'écran
  const carre = document.createElement("canvas"), cote = Math.round(c * dpr), m = Math.min(img.naturalWidth, img.naturalHeight);
  carre.width = carre.height = cote;
  carre.getContext("2d")!.drawImage(img, (img.naturalWidth - m) / 2, (img.naturalHeight - m) / 2, m, m, 0, 0, cote, cote);
  const gauche = marge + (sens > 0 ? 0 : c), colonnes = Math.ceil(c / 3);
  const dessine = (tau: number) => {
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    g.clearRect(0, 0, l, h);
    const point = (u: number) => { // u : 0 au bord gauche de la photo, 1 au bord droit
      const x = Math.min(1, Math.max(0, tau * (1 + RETARD) - RETARD * (sens > 0 ? 1 - u : u)));
      return [gauche + (u + sens * (place(AVANCE, x) + depart * Math.max(0, 1 - x / 0.13))) * c, marge + place(ECART, x) * c];
    };
    let [x0, y0] = point(0);
    for (let k = 0; k < colonnes; k++) {
      const [x1, y1] = point((k + 1) / colonnes);
      g.drawImage(carre, (k / colonnes) * cote, 0, cote / colonnes, cote, x0, (y0 + y1) / 2, Math.max(0.5, x1 - x0) + (k < colonnes - 1 ? 0.7 : 0), c);
      [x0, y0] = [x1, y1];
    }
  };
  dessine(0);
  rangee.append(toile);
  return new Promise((fini) => {
    const t0 = performance.now();
    const image = (now: number) => {
      const tau = Math.min(1, Math.max(0, (now - t0) / DUREE));
      dessine(tau);
      if (tau < 1 && toile.isConnected) requestAnimationFrame(image); else fini(toile);
    };
    requestAnimationFrame(image);
  });
}

// Une rangée : la photo d'un côté, le titre de l'autre. Un premier clic gare la photo sur le titre, et la place laissée libre raconte le projet ; un second l'ouvre.
// Au clavier et pour les lecteurs d'écran, c'est un lien ordinaire vers le projet.
function Rangee({ p, i, n, lang }: { p: Project; i: number; n: number; lang: Lang }) {
  const lien = useRef<HTMLAnchorElement>(null), boite = useRef<HTMLSpanElement>(null), hd = useRef<HTMLImageElement>(null), mini = useRef<HTMLImageElement>(null);
  const [etat, setEtat] = useState<"libre" | "roule" | "garee">("libre");
  const router = useRouter();
  const url = loc(lang, `/projets/${p.slug}`);
  const sens = i % 2 ? -1 : 1; // la photo est à gauche une fois sur deux
  const clic = async (e: React.MouseEvent) => {
    if (e.detail === 0 || e.metaKey || e.ctrlKey || e.shiftKey || etat === "garee") { note(p.slug); return; }
    e.preventDefault();
    if (etat === "roule") return;
    router.prefetch(url);
    const img = [hd.current!, mini.current!].find((x) => x.complete && x.naturalWidth);
    if (!img || matchMedia("(prefers-reduced-motion: reduce)").matches) { setEtat("garee"); return; }
    const rangee = lien.current!, b = boite.current!;
    const decale = b.getBoundingClientRect().left - rangee.getBoundingClientRect().left - (sens > 0 ? 0 : rangee.clientHeight); // déjà avancée par le survol
    const manoeuvre = gare(img, rangee, sens, (decale * sens) / rangee.clientHeight);
    flushSync(() => setEtat("roule"));
    const toile = await manoeuvre;
    flushSync(() => setEtat("garee"));
    requestAnimationFrame(() => requestAnimationFrame(() => toile.remove()));
  };
  const cote = (droite: boolean) => cn("absolute top-0 size-[var(--c)]", droite ? "left-[var(--c)]" : "left-0");
  const texte = "flex flex-col justify-between border border-foreground bg-background p-3 lg:p-5";
  const titre = "text-balance font-semibold leading-[1.05] tracking-tight";
  return (
    <Link
      ref={lien}
      href={url}
      prefetch={false}
      aria-label={p.title}
      data-projet={p.slug}
      data-etat={etat}
      draggable={false}
      onClick={clic}
      className={cn("group relative -mt-px block h-[var(--c)] w-[calc(2*var(--c))] select-none outline-none focus-visible:z-10 focus-visible:ring-2 focus-visible:ring-foreground", etat === "roule" && "z-20")}
    >
      {/* sous la photo : le projet en quelques mots, visible une fois la photo garée en face */}
      <span aria-hidden className={cn(cote(sens < 0), texte, etat === "libre" && "invisible")}>
        <span className={cn(ETIQUETTE, "flex justify-between")}><span>n° {String(i + 1).padStart(2, "0")}/{n}</span><span>{p.text?.year}</span></span>
        <span className="block min-h-0">
          <span className={cn(titre, "block text-[clamp(1rem,2cqw,2rem)]")}>{p.title}</span>
          {p.text?.accroche && <span className="mt-2 line-clamp-4 text-xs leading-snug text-muted-foreground lg:mt-4 lg:text-lg">{p.text.accroche}</span>}
        </span>
        <span className={ETIQUETTE}>{t(lang, "voir le projet")}</span>
      </span>
      <span aria-hidden className={cn(cote(sens > 0), texte)}>
        <span className={cn(ETIQUETTE, "flex justify-between")}><span>n° {String(i + 1).padStart(2, "0")}/{n}</span><span>{p.text?.year}</span></span>
        <span className={cn(titre, "block text-[clamp(1.25rem,4.4cqw,4.5rem)]")}>{p.title}</span>
        <span className="text-xs leading-snug text-muted-foreground lg:text-sm">{p.text?.themes?.map((x) => t(lang, x)).join(" · ")}</span>
      </span>
      <span
        ref={boite}
        className={cn(cote(sens < 0 !== (etat === "garee")), "overflow-hidden bg-foreground/5",
          etat === "roule" && "invisible",
          // au survol, la photo avance d'un rien vers le titre
          etat === "libre" && cn("transition-transform duration-300 ease-out", sens > 0 ? "[@media(hover:hover)]:group-hover:translate-x-[4%]" : "[@media(hover:hover)]:group-hover:-translate-x-[4%]"))}
      >
        {/* la miniature dessous, le temps que la grande arrive */}
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img ref={mini} src={photo(p, true)} alt="" draggable={false} className="absolute inset-0 size-full object-cover" />
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img ref={hd} src={photo(p)} alt="" loading={i < 2 ? undefined : "lazy"} draggable={false} className="absolute inset-0 size-full object-cover" />
      </span>
    </Link>
  );
}

// Tous les projets sous le jeu, en damier de deux gros carrés, collé au bord droit sur grand écran : une photo et un titre par rangée, en changeant de côté à chaque fois.
export function Damier({ projects, lang, page }: { projects: Project[]; lang: Lang; page: React.RefObject<HTMLDivElement | null> }) {
  const zone = useRef<HTMLElement>(null);
  const stage = pageCv(lang).sections[0].items[0]; // « stage recherché » : première ligne de cv.json
  const tags = useMemo(() => tagsDe(projects), [projects]);
  const [tag, setTag] = useState<string | null>(null);
  // les plus récents d'abord ; dans une même année, le dernier ajouté passe devant ; les projets de la catégorie choisie remontent en tête
  const range = useMemo(() => {
    const dedans = (x: Project) => !tag || !!x.text?.themes.includes(tag);
    const recents = [...projects].reverse().sort((a, b) => Number(b.text?.year ?? 0) - Number(a.text?.year ?? 0));
    return [...recents.filter(dedans), ...recents.filter((x) => !dedans(x))];
  }, [projects, tag]);

  // le menu du site reste caché, pour laisser tout l'écran au jeu et aux images : il n'arrive qu'à la toute fin (ou au clavier)
  const [menu, setMenu] = useState(false);
  useEffect(() => {
    const el = page.current!;
    const suit = () => setMenu(el.scrollTop > 0 && el.scrollTop + el.clientHeight > el.scrollHeight - 24);
    el.addEventListener("scroll", suit, { passive: true });
    return () => el.removeEventListener("scroll", suit);
  }, [page]);

  useEffect(() => {
    const { carre, ...reste } = history.state ?? {};
    if (!carre) return;
    history.replaceState(reste, ""); // une seule fois : recharger la page repart du jeu
    zone.current?.querySelector(`[data-projet="${CSS.escape(carre)}"]`)?.scrollIntoView({ block: "center" });
  }, []);

  return (
    <section ref={zone} aria-label={t(lang, "tous les projets")} className="pb-[15cqh] [--c:50cqw] lg:[--c:min(44cqw,92cqh)]">
      {!menu && <style>{"[data-menu]:not(:has(:focus-visible)){translate:0 -100%}"}</style>}
      <div className="ml-auto w-[calc(2*var(--c))]">
        <div className="flex flex-col divide-y divide-foreground border border-foreground lg:flex-row lg:divide-x lg:divide-y-0">
          <p className={cn(ETIQUETTE, "whitespace-nowrap px-3 py-2.5 text-muted-foreground max-sm:text-[10px] max-sm:tracking-normal lg:px-5")}>{stage.what} · {stage.when}</p>
          {/* les catégories : un clic fait remonter les projets de l'une d'elles */}
          <div role="group" aria-label={t(lang, "catégories")} className="flex flex-1 divide-x divide-foreground">
            <BoutonsTags tags={tags} tag={tag} onChange={(x) => { setTag(x); zone.current?.scrollIntoView({ behavior: "smooth" }); }} lang={lang} sansCadre className={cn(ETIQUETTE, "flex-auto border-foreground py-2.5 aria-pressed:bg-foreground aria-pressed:text-background")} />
          </div>
        </div>
        {range.map((p, i) => <Rangee key={p.slug} p={p} i={i} n={range.length} lang={lang} />)}
      </div>
    </section>
  );
}
