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
// recadrage carré de chaque couverture sur son objet (scripts/cadrage-carre.py)
import cadrage from "@/data/cadrage.json";
// versions HD des couvertures, même image que la miniature
import rondsHd from "@/data/ronds-hd.json";

// Le projet ouvert est noté dans l'entrée de l'historique : au retour (navigateur, ou flèche de l'en-tête), le damier se remet dessus.
const note = (slug: string) => history.replaceState({ ...history.state, carre: slug }, "");

const hd = (p: Project) => {
  const f = (rondsHd as Record<string, string>)[p.slug];
  return f ? asset(`/projects/${p.slug}/${f}`) : p.cover.src;
};
// l'image montrée au survol (des mains, quelqu'un qui utilise l'objet…), en grand quand elle existe parmi les photos du projet
const SURVOL_HD: Record<string, string> = { gorillachoc: "03.webp", "le-choix-de-malo": "01.webp", "porte-cle-jeton-de-caddie": "plein.webp", ludilove: "plein.webp" };
const survol = (p: Project) => p.hover && (SURVOL_HD[p.slug] ? asset(`/projects/${p.slug}/${SURVOL_HD[p.slug]}`) : p.hover.src);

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
  const [px, py] = getComputedStyle(img).objectPosition.split(" ").map((v) => parseFloat(v) / 100);
  carre.getContext("2d")!.drawImage(img, (img.naturalWidth - m) * px, (img.naturalHeight - m) * py, m, m, 0, 0, cote, cote);
  const gauche = marge + (sens > 0 ? 0 : c), colonnes = Math.ceil(c / 3);
  const dessine = (tau: number) => {
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    g.clearRect(0, 0, l, h);
    const point = (u: number) => { // u : 0 au bord gauche de la photo, 1 au bord droit
      const x = Math.min(1, Math.max(0, tau * (1 + RETARD) - RETARD * (sens > 0 ? 1 - u : u)));
      // partie du survol, elle recule ; déjà tirée au doigt ou à la souris, elle repart de là où elle est
      const avance = depart > 0.06 && x < 0.56 ? Math.max(depart, place(AVANCE, x)) : place(AVANCE, x) + (depart > 0.06 ? 0 : depart * Math.max(0, 1 - x / 0.13));
      return [gauche + (u + sens * avance) * c, marge + place(ECART, x) * c];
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

// Une rangée : la photo d'un côté, le titre de l'autre. Au survol (ou le doigt posé dessus), l'autre image du projet apparaît.
// Un clic, ou la photo tirée vers le titre, et elle vient s'y garer : le projet s'ouvre. Au clavier et pour les lecteurs d'écran, c'est un lien ordinaire.
function Rangee({ p, i, lang, efface }: { p: Project; i: number; lang: Lang; efface: boolean }) {
  const lien = useRef<HTMLAnchorElement>(null), boite = useRef<HTMLSpanElement>(null);
  const [etat, setEtat] = useState<"libre" | "roule" | "garee">("libre");
  const [tenu, setTenu] = useState(false); // le doigt est maintenu sur la photo
  const geste = useRef({ minuteur: 0, actif: false, doigt: false, long: false, x: 0, dx: 0 });
  useEffect(() => { const a = geste.current; return () => clearTimeout(a.minuteur); }, []);
  const router = useRouter();
  const url = loc(lang, `/projets/${p.slug}`);
  const sens = i % 2 ? -1 : 1; // la photo est à gauche une fois sur deux

  const demarre = async () => {
    if (etat !== "libre") return;
    router.prefetch(url);
    const rangee = lien.current!, b = boite.current!;
    const visibles = [...b.querySelectorAll("img")].filter((x) => x.complete && x.naturalWidth && Number(getComputedStyle(x).opacity) > 0.5);
    const img = visibles.at(-1); // celle du dessus
    if (img && !matchMedia("(prefers-reduced-motion: reduce)").matches) {
      const decale = b.getBoundingClientRect().left - rangee.getBoundingClientRect().left - (sens > 0 ? 0 : rangee.clientHeight); // déjà avancée, par le survol ou en la tirant
      const manoeuvre = gare(img, rangee, sens, (decale * sens) / rangee.clientHeight);
      flushSync(() => setEtat("roule"));
      b.style.transform = "";
      await manoeuvre; // le canevas reste, photo garée, jusqu'à ce que la page du projet arrive
      if (!rangee.isConnected) return; // parti ailleurs entre-temps
    }
    setEtat("garee");
    note(p.slug);
    router.push(url);
  };
  const lache = () => {
    const a = geste.current;
    clearTimeout(a.minuteur); a.actif = false; setTenu(false);
  };
  const remet = () => { if (boite.current) boite.current.style.transform = ""; };
  const cote = (droite: boolean) => cn("absolute top-0 size-[var(--c)]", droite ? "left-[var(--c)]" : "left-0");
  const image = "absolute inset-0 size-full object-cover", cadre = { objectPosition: (cadrage as Record<string, string>)[p.slug] };
  const surv = survol(p);
  return (
    <Link
      ref={lien}
      href={url}
      prefetch={false}
      aria-label={p.title}
      data-projet={p.slug}
      data-etat={etat}
      draggable={false}
      onPointerDown={(e) => {
        const a = geste.current;
        clearTimeout(a.minuteur);
        Object.assign(a, { actif: e.button === 0 && boite.current!.contains(e.target as Node), doigt: e.pointerType === "touch", long: false, x: e.clientX, dx: 0 });
        if (a.doigt) a.minuteur = window.setTimeout(() => { a.long = true; setTenu(true); }, 250);
      }}
      onPointerMove={(e) => {
        const a = geste.current;
        if (!a.actif || etat !== "libre") return;
        a.dx = Math.min(0.9 * lien.current!.clientHeight, Math.max(0, (e.clientX - a.x) * sens)); // seulement vers le titre
        if (a.dx > 8) clearTimeout(a.minuteur);
        boite.current!.style.transform = a.dx > 8 ? `translateX(${a.dx * sens}px)` : "";
      }}
      onPointerUp={() => {
        const a = geste.current;
        lache();
        if (a.doigt && a.dx > 30) demarre(); // à la souris, c'est le clic qui suit qui la lance
        else if (a.doigt) remet();
      }}
      onPointerCancel={() => { lache(); remet(); }} // le doigt fait défiler la page
      onPointerLeave={() => { if (!geste.current.doigt) { lache(); remet(); } }}
      onContextMenu={(e) => { if (geste.current.doigt) e.preventDefault(); }} // pas de menu du lien par-dessus l'image
      onClick={(e) => {
        if (e.detail === 0 || e.metaKey || e.ctrlKey || e.shiftKey) { note(p.slug); return; }
        e.preventDefault();
        if (geste.current.long) geste.current.long = false; // le doigt était maintenu pour voir l'autre image
        else demarre();
      }}
      className={cn("group relative block h-[var(--c)] w-[calc(2*var(--c))] touch-pan-y select-none outline-none transition-opacity duration-300 [-webkit-touch-callout:none] focus-visible:z-10 focus-visible:ring-2 focus-visible:ring-foreground",
        etat !== "libre" && "z-20", efface && "opacity-15 focus-visible:opacity-100 [@media(hover:hover)]:hover:opacity-100")}
    >
      {/* le titre, en haut, collé à la photo */}
      <span aria-hidden className={cn(cote(sens > 0), "block p-3 lg:p-8", sens < 0 && "text-right")}>
        <span className="block text-balance text-lg font-semibold leading-tight tracking-tight sm:text-2xl lg:text-4xl">{p.title}</span>
        {p.text?.year && <span className="mt-1 block font-semibold lg:mt-3 lg:text-lg">{p.text.year}</span>}
        <span className="block text-xs text-muted-foreground sm:text-sm">{p.text?.themes?.map((x) => t(lang, x)).join(" · ")}</span>
      </span>
      <span
        ref={boite}
        className={cn(cote(sens < 0 !== (etat === "garee")), "z-[1] overflow-hidden bg-foreground/5", etat === "roule" && "invisible")}
      >
        {/* la miniature dessous, le temps que la grande arrive */}
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={p.cover.src} alt="" draggable={false} style={cadre} className={image} />
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={hd(p)} alt="" loading={i < 2 ? undefined : "lazy"} draggable={false} style={cadre} className={image} />
        {surv && (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={surv} alt="" loading="lazy" draggable={false} style={cadre} className={cn(image, "transition-opacity duration-300 ease-out", tenu ? "opacity-100" : "opacity-0 [@media(hover:hover)]:group-hover:opacity-100")} />
        )}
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

  // le nom, en haut, reste caché, pour laisser tout l'écran au jeu et aux images : il n'arrive qu'à la toute fin (ou au clavier)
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
    <section ref={zone} aria-label={t(lang, "tous les projets")} className="pb-[15cqh] pt-3 [--c:50cqw] lg:[--c:min(44cqw,92cqh)]">
      {!menu && <style>{"[data-menu]:not(:has(:focus-visible)){translate:0 -100%}"}</style>}
      {/* du menu, il ne reste ici que le nom, sans fond, qui s'inverse sur les photos ; écran étroit : tout en bas, sous le dernier projet, pour ne pas couvrir un titre. Au clavier, le menu entier revient. */}
      <style>{`[data-menu]:not(:has(:focus-visible)){background:none;color:#fff;mix-blend-mode:difference;pointer-events:none}
[data-menu]:not(:has(:focus-visible))>:first-child{pointer-events:auto}
[data-menu]:not(:has(:focus-visible))>:not(:first-child){opacity:0}
@media(max-width:1023.98px){[data-menu]:not(:has(:focus-visible)){top:auto;bottom:2rem${menu ? "" : ";visibility:hidden"}}}`}</style>
      <div className="ml-auto w-[calc(2*var(--c))]">
        <div className="max-lg:px-4 lg:pr-8">
          <p className="mb-2 text-sm lowercase text-muted-foreground">{stage.what} · {stage.when}</p>
          {/* les catégories, étalées sur la largeur : un clic fait remonter les projets de l'une d'elles et estompe les autres */}
          <div role="group" aria-label={t(lang, "catégories")} className="mb-3 flex justify-between">
            <BoutonsTags tags={tags} tag={tag} onChange={(x) => { setTag(x); zone.current?.scrollIntoView({ behavior: "smooth" }); }} lang={lang} sansCadre className="py-1" />
          </div>
        </div>
        {range.map((p, i) => <Rangee key={p.slug} p={p} i={i} lang={lang} efface={!!tag && !p.text?.themes.includes(tag)} />)}
      </div>
    </section>
  );
}
