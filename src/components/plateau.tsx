"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { asset, viewIndices, type Project } from "@/lib/projects";
import { DIRECTIONS, deplace, depart, grille, type Direction } from "@/lib/plateau";
import { cn } from "@/lib/utils";
// même recadrage carré que le cercle (scripts/cadrage-carre.py)
import cadrage from "@/data/cadrage.json";
// aperçus des cases libres : 4 petits GIF par projet (public/projects/<slug>/apercu-k.gif), avec leur lumière ;
// un extrait par vidéo du projet, puis un tour de l'objet rendu dans Blender, sinon une photo dont le cadre tourne ; jamais deux fois la même image
// (scripts : C:/claude/3d/_captures-portfolio/scripts/apercus_trame.py, apercus_tours_lot.py puis apercus_gifs.py)
import apercus from "@/data/apercus.json";

const cadreDe = (p: Project) => ({ objectPosition: (cadrage as Record<string, string>)[p.slug] });
const categories = (p: Project) => p.text?.themes?.join(" · ");
const DOUX = "ease-[cubic-bezier(0.22,1,0.36,1)]";

// sur une case libre où le rond peut aller : un aperçu de ce qu'il y a dedans, gris très pâle, en trame de petits ronds (pas inversé : en négatif, le fond blanc des photos se couvrait de points et cachait l'objet) ;
// GIF de l'intérieur du projet, choisis un à un pour bien rendre en points (apercus.json : fichier, brightness b, contrast c
// qui gardent le fond clair et font sortir l'objet) ; un par case libre ; « open » fin, sur une pastille claire
// trame : l'image floutée + une grille de points en dégradé, fondues en « screen » puis seuillées par un fort contraste ;
// plus l'endroit est sombre, plus le point est gros. multiply : le blanc disparaît sur le fond du site, il ne reste que des points gris pâles
const TRAME = { backgroundImage: "radial-gradient(circle, #000 0, #fff 4px)", backgroundSize: "4px 4px" };
function Apercu({ p, k }: { p: Project; k: number }) {
  const choix = (apercus as Record<string, { f: string; b: number; c: number }[]>)[p.slug];
  const ch = choix?.[k % choix.length];
  // projet ajouté depuis le choix : 2e planche « produit » et lumière par défaut
  const produit = viewIndices(p, "produit");
  const im = ch ? { src: asset(`/projects/${p.slug}/${ch.f}`), sm: undefined } : produit.length ? p.images[produit[(1 + k) % produit.length]] : p.cover;
  const filtre = `blur(1px) brightness(${ch ? ch.b : 0.6}) contrast(${ch ? ch.c : 1}) grayscale(1)`;
  return (
    <>
      <span className="absolute inset-0 overflow-hidden rounded-full opacity-30 mix-blend-multiply">
        <span className="relative block size-full bg-white [filter:contrast(20)]">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={im.sm ?? im.src} alt="" decoding="async" draggable={false} style={{ filter: filtre, ...(im === p.cover ? cadreDe(p) : {}) }} className="absolute inset-0 size-full object-cover" />
          <span className="absolute inset-0 mix-blend-screen" style={TRAME} />
        </span>
      </span>
      <span className="absolute inset-0 grid place-content-center"><span className="rounded-full bg-background/85 px-2 py-px text-xs font-light tracking-wide text-foreground/80">open</span></span>
    </>
  );
}

// Ordinateur : plateau de jeu, chaque projet est un rond posé sur une grille (placés au hasard à la première arrivée,
// puis gardés tels quels, poussées comprises, tant que l'onglet reste ouvert : en revenant, rien n'a bougé).
// On tire un rond : il découvre son titre caché dessous, puis avance d'une case dans ce sens en poussant ceux qui sont
// devant lui (les flèches du clavier aussi) ; l'animation finie, le projet s'ouvre. Remis à sa place ou cliqué : rien.
// Téléphone : une longue bande verticale de ronds qui monte toute seule et défile au pouce ; le titre de chaque projet
// est caché sous son rond, on le découvre en poussant le rond de côté.
// people : comme sur l'index, l'image avec la personne par défaut et l'objet seul au survol.
export function Plateau({ projects, people = false, className }: { projects: Project[]; people?: boolean; className?: string }) {
  const [telephone, setTelephone] = useState(false);
  useEffect(() => {
    const mq = window.matchMedia("(max-width: 639px)");
    const maj = () => setTelephone(mq.matches);
    maj();
    mq.addEventListener("change", maj);
    return () => mq.removeEventListener("change", maj);
  }, []);
  return telephone ? (
    <Bande projects={projects} people={people} className={className} />
  ) : (
    <Grille projects={projects} people={people} className={className} />
  );
}

// place des ronds gardée pendant la visite (sessionStorage), une par taille de grille :
// une fenêtre un moment plus petite n'efface pas l'ordre de la grande
type Etat = { cols: number; rows: number; cases: number[] };
const cle = (cols: number, rows: number) => `plateau-cases-${cols}x${rows}`;
const relu = (cols: number, rows: number, n: number): number[] | null => {
  try {
    const cases = JSON.parse(sessionStorage.getItem(cle(cols, rows)) ?? "null") as number[] | null;
    return cases?.length === n ? cases : null;
  } catch {
    return null;
  }
};

const TOUCHES: Record<string, Direction> = { ArrowUp: "haut", ArrowDown: "bas", ArrowLeft: "gauche", ArrowRight: "droite" };

function Grille({ projects, people, className }: { projects: Project[]; people: boolean; className?: string }) {
  const zone = useRef<HTMLDivElement>(null);
  // la grille dépend de la forme de l'écran : calculée dans le navigateur, refaite si l'écran change de forme
  const [etat, setEtat] = useState<Etat | null>(null);
  useEffect(() => {
    if (etat) try { sessionStorage.setItem(cle(etat.cols, etat.rows), JSON.stringify(etat.cases)); } catch {}
  }, [etat]);
  const [choisie, setChoisie] = useState<string | null>(null);
  const ouverture = useRef<ReturnType<typeof setTimeout>>(undefined); // projet qui va s'ouvrir après le glissé
  useEffect(() => () => clearTimeout(ouverture.current), []);
  // glissé en cours sur un rond : il suit un peu le pointeur
  const [tire, setTire] = useState<{ i: number; x: number; y: number; dx: number; dy: number; w: number } | null>(null);
  const aGlisse = useRef(false); // un glissé vient de finir : le clic qui suit ne compte pas
  const prise = useRef<{ i: number; x: number; y: number; w: number } | null>(null); // départ du glissé, lu sans attendre l'affichage
  // petites flèches du survol : cachées dès qu'on clique le rond, elles reviennent au survol suivant
  const [sansFleches, setSansFleches] = useState<number | null>(null);
  const n = projects.length;
  const router = useRouter();

  useEffect(() => {
    const z = zone.current;
    if (!z) return;
    const ro = new ResizeObserver(() => {
      if (!z.clientWidth || !z.clientHeight) return;
      const { cols, rows } = grille(n, z.clientWidth / z.clientHeight);
      setEtat((o) => {
        if (o && o.cols === cols && o.rows === rows && o.cases.length === n) return o;
        return { cols, rows, cases: relu(cols, rows, n) ?? depart(n, cols * rows) };
      });
    });
    ro.observe(z);
    return () => ro.disconnect();
  }, [n]);

  // sens du glissé une fois assez loin pour pousser (un tiers de rond), sinon null
  const sens = (dx: number, dy: number, w: number): Direction | null =>
    Math.max(Math.abs(dx), Math.abs(dy)) < w * 0.35 ? null : Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? "droite" : "gauche") : dy > 0 ? "bas" : "haut";

  // comme aux échecs : pendant qu'on tire un rond, un rond gris fin avec « open » marque chaque case où il peut aller (plus foncé : celle visée)
  const cibles =
    tire && etat
      ? (Object.keys(DIRECTIONS) as Direction[]).flatMap((dir) => {
          if (deplace(etat.cases, etat.cols, etat.rows, tire.i, dir) === etat.cases) return [];
          const [dx, dy] = DIRECTIONS[dir];
          const c = etat.cases[tire.i];
          const col = (c % etat.cols) + dx, row = Math.floor(c / etat.cols) + dy;
          return [{ dir, col, row, libre: !etat.cases.includes(row * etat.cols + col) }];
        })
      : [];
  const vise = tire ? sens(tire.dx, tire.dy, tire.w) : null;

  const bouge = (i: number, dir: Direction) => {
    if (!etat) return;
    setChoisie(projects[i].slug);
    setEtat({ ...etat, cases: deplace(etat.cases, etat.cols, etat.rows, i, dir) });
  };

  return (
    <div
      ref={zone}
      className={cn("grid place-items-center [container-type:size]", className)}
      // clic dans le vide : plus de rond choisi
      onClick={(e) => { if (e.target === e.currentTarget) setChoisie(null); }}
    >
      {etat && (
        <div
          className="relative"
          onClick={(e) => { if (e.target === e.currentTarget) setChoisie(null); }}
          style={{ width: `min(100cqw, calc(100cqh * ${etat.cols / etat.rows}))`, aspectRatio: `${etat.cols} / ${etat.rows}` }}
        >
          {cibles.map(({ dir, col, row, libre }, k) => (
            <span
              key={dir}
              aria-hidden
              className="pointer-events-none absolute left-0 top-0 animate-in fade-in"
              style={{ width: `${100 / etat.cols}%`, height: `${100 / etat.rows}%`, transform: `translate(${col * 100}%, ${row * 100}%)` }}
            >
              {libre && tire ? (
                // case libre : aperçu du projet tiré, à la taille du rond
                <span className={cn("absolute inset-[13%] rounded-full border transition-colors duration-200", vise === dir ? "border-foreground/60" : "border-foreground/25")}>
                  <Apercu p={projects[tire.i]} k={k} />
                </span>
              ) : (
                <span className={cn("absolute inset-[7%] grid place-content-center rounded-full border text-sm font-light tracking-wide text-foreground/30 transition-colors duration-200", vise === dir ? "border-foreground/60" : "border-foreground/25")}>
                  open
                </span>
              )}
            </span>
          ))}
          {projects.map((p, i) => {
            const cadre = cadreDe(p);
            const c = etat.cases[i];
            const col = c % etat.cols, row = Math.floor(c / etat.cols);
            const sel = choisie === p.slug;
            const t = tire?.i === i ? tire : null;
            // le rond tiré suit le pointeur (comme sur téléphone), freiné : il découvre le titre caché dessous ;
            // lâché, il avance d'une case dans ce sens et pousse ceux qui sont devant lui
            // il suit le pointeur librement jusqu'à une case (le titre est alors tout découvert), puis plus durement
            const freine = (d: number, w: number) => Math.sign(d) * (Math.abs(d) < w ? Math.abs(d) : w + (Math.abs(d) - w) * 0.25);
            const suit = t ? { x: freine(t.dx, t.w), y: freine(t.dy, t.w) } : null;
            // les directions où ce rond peut être poussé (case vide avant le bord)
            const possibles = (Object.keys(DIRECTIONS) as Direction[]).filter((d) => deplace(etat.cases, etat.cols, etat.rows, i, d) !== etat.cases);
            return (
              <div
                key={p.slug}
                className={cn(
                  "group absolute left-0 top-0 transition-transform duration-500 hover:z-10 focus-within:z-10 motion-reduce:transition-none",
                  DOUX,
                  sel && "z-20 hover:z-20 focus-within:z-20"
                )}
                style={{ width: `${100 / etat.cols}%`, height: `${100 / etat.rows}%`, transform: `translate(${col * 100}%, ${row * 100}%)` }}
              >
                {/* le titre seul, au milieu, caché sous le rond (comme sur téléphone) */}
                <Link
                  href={`/projets/${p.slug}`}
                  prefetch={false}
                  tabIndex={-1}
                  className={cn(
                    "pointer-events-none absolute inset-[6%] grid place-content-center text-balance text-center text-sm font-semibold leading-tight",
                    // un carré dépasse d'un rond dans les coins : le titre n'apparaît que quand on tire le rond
                    "transition-opacity duration-300",
                    t ? "opacity-100" : "opacity-0"
                  )}
                >
                  {p.title}
                </Link>
                <button
                  type="button"
                  aria-pressed={sel}
                  aria-label={`${p.title} : le glisser d'un côté pour le pousser et ouvrir le projet (au clavier : flèches pour pousser, Entrée pour ouvrir)`}
                  onClick={(e) => {
                    if (aGlisse.current) { aGlisse.current = false; return; }
                    // on n'entre qu'en glissant le rond d'un côté : un clic de souris ne fait rien ; Entrée au clavier ouvre
                    if (e.detail === 0) router.push(`/projets/${p.slug}`);
                  }}
                  onKeyDown={(e) => {
                    if (TOUCHES[e.key]) { e.preventDefault(); bouge(i, TOUCHES[e.key]); }
                    else if (e.key === "Escape") setChoisie(null);
                  }}
                  onPointerDown={(e) => {
                    if (e.button !== 0 || ouverture.current) return;
                    setSansFleches(i);
                    e.currentTarget.setPointerCapture(e.pointerId);
                    prise.current = { i, x: e.clientX, y: e.clientY, w: e.currentTarget.offsetWidth };
                    setTire({ ...prise.current, dx: 0, dy: 0 });
                  }}
                  onPointerMove={(e) => {
                    const t = prise.current;
                    if (t?.i === i) setTire({ ...t, dx: e.clientX - t.x, dy: e.clientY - t.y });
                  }}
                  onPointerUp={(e) => {
                    const t = prise.current;
                    if (t?.i !== i) return;
                    prise.current = null;
                    setTire(null);
                    aGlisse.current = true;
                    // position du lâcher lue sur l'événement (l'état peut avoir une image de retard)
                    const dx = e.clientX - t.x, dy = e.clientY - t.y;
                    // lâché près de sa place (remis sur son titre) : il revient, rien ne s'ouvre
                    const dir = sens(dx, dy, t.w);
                    if (!dir) return;
                    bouge(i, dir);
                    // une fois le rond arrivé (transition de 500 ms plus haut), on entre dans le projet
                    ouverture.current = setTimeout(() => router.push(`/projets/${p.slug}`), 560);
                  }}
                  onPointerCancel={() => { prise.current = null; setTire(null); }}
                  onPointerLeave={() => setSansFleches((k) => (k === i ? null : k))}
                  style={suit ? { translate: `${suit.x}px ${suit.y}px` } : undefined}
                  className={cn(
                    "absolute inset-[13%] cursor-pointer touch-none overflow-hidden rounded-full shadow-sm outline-offset-2 transition-[translate,scale,box-shadow] duration-500 active:scale-95 group-hover:scale-110 motion-reduce:transition-none",
                    DOUX,
                    t && "cursor-grabbing transition-none",
                    sel && "shadow-md"
                  )}
                >
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={p.cover.sm ?? p.cover.src} alt="" decoding="async" draggable={false} style={cadre} className="block size-full object-cover" />
                  {/* même survol que sur l'index : l'autre image de la paire (avec ou sans la personne) */}
                  {p.hover && (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={p.hover.sm ?? p.hover.src}
                      alt=""
                      loading="lazy"
                      decoding="async"
                      draggable={false}
                      style={cadre}
                      className={cn(
                        "pointer-events-none absolute inset-0 size-full object-cover transition-[opacity,clip-path] duration-500 [clip-path:circle(150%_at_50%_100%)]",
                        DOUX,
                        // rond choisi : l'image avec la main arrive, en s'ouvrant depuis le bas
                        sel
                          ? "opacity-100"
                          : people
                          ? "opacity-100 group-hover:opacity-0 group-focus-within:opacity-0"
                          : "opacity-0 [clip-path:circle(0%_at_50%_100%)] group-hover:opacity-100 group-hover:[clip-path:circle(150%_at_50%_100%)] group-focus-within:opacity-100 group-focus-within:[clip-path:circle(150%_at_50%_100%)]"
                      )}
                    />
                  )}
                </button>
                {/* au survol : de toutes petites flèches très fines et grises, dehors, juste au bord du rond, du côté de chaque case où il peut aller ;
                    elles arrivent en glissant vers l'extérieur (même boîte que le rond, qui grossit de 10 % au survol) */}
                {!t && sansFleches !== i && (
                  <span aria-hidden className="pointer-events-none absolute inset-[13%]">
                    {possibles.map((d) => {
                      const [dx, dy] = DIRECTIONS[d];
                      return (
                        <svg
                          key={d}
                          viewBox="0 0 10 10"
                          style={{ "--dx": dx, "--dy": dy, left: `calc(50% + ${dx} * (55% + 9px))`, top: `calc(50% + ${dy} * (55% + 9px))` } as React.CSSProperties}
                          className={cn(
                            "absolute size-2.5 text-neutral-400 opacity-0 transition-[opacity,translate] duration-500 motion-reduce:transition-none",
                            "[translate:calc(-50%-var(--dx)*7px)_calc(-50%-var(--dy)*7px)] group-hover:opacity-100 group-hover:[translate:-50%_-50%]",
                            DOUX
                          )}
                        >
                          <path d="M3.5 2 6.5 5 3.5 8" transform={`rotate(${Math.atan2(dy, dx) * 57.2958} 5 5)`} fill="none" stroke="currentColor" strokeWidth="0.8" strokeLinecap="round" strokeLinejoin="round" />
                        </svg>
                      );
                    })}
                  </span>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

function Bande({ projects, people, className }: { projects: Project[]; people: boolean; className?: string }) {
  const bande = useRef<HTMLDivElement>(null);
  const n = projects.length;
  // la liste est posée trois fois : on défile dans celle du milieu et on saute d'une longueur aux bords (bande sans fin)
  const tour = [...projects, ...projects, ...projects];
  // rond poussé de côté par le pouce : son titre, caché dessous, apparaît
  const [pousse, setPousse] = useState<{ k: number; dx: number; tient: boolean; loin?: boolean } | null>(null);
  const depart = useRef<{ k: number; x: number } | null>(null);
  const aGlisse = useRef(false);
  const retour = useRef<ReturnType<typeof setTimeout>>(undefined);
  const router = useRouter();
  useEffect(() => () => clearTimeout(retour.current), []);

  useEffect(() => {
    const el = bande.current;
    if (!el || n < 2) return;
    const pas = () => (el.children[1] as HTMLElement).offsetTop - (el.children[0] as HTMLElement).offsetTop;
    el.scrollTop = n * pas(); // au début de la liste du milieu
    let pos = el.scrollTop;
    let vitesse = 0;
    let touche = false;
    let repos = 0; // instant où la montée automatique peut reprendre
    const calme = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let avant = performance.now();
    let image = 0;

    const surDefile = () => {
      const longueur = n * pas();
      // shortcut: le saut d'une longueur peut faire un petit à-coup pendant l'élan du pouce sur iOS ; à revoir si ça se voit
      if (el.scrollTop < longueur * 0.5) el.scrollTop += longueur;
      else if (el.scrollTop > longueur * 1.5) el.scrollTop -= longueur;
    };
    const tick = (t: number) => {
      const dt = Math.min(0.05, (t - avant) / 1000);
      avant = t;
      const libre = !touche && t > repos && !calme;
      // la vitesse monte et descend en douceur (22 px/s, les ronds montent)
      vitesse += ((libre ? 22 : 0) - vitesse) * Math.min(1, dt * 2.5);
      if (libre || vitesse > 0.5) {
        if (Math.abs(el.scrollTop - pos) > 2) pos = el.scrollTop; // le pouce ou un saut l'a déplacée
        pos += vitesse * dt;
        el.scrollTop = pos;
      } else pos = el.scrollTop;
      image = requestAnimationFrame(tick);
    };
    const prend = () => { touche = true; vitesse = 0; };
    const lache = () => { touche = false; repos = performance.now() + 1800; };
    const roule = () => { repos = performance.now() + 1800; vitesse = 0; };
    el.addEventListener("scroll", surDefile, { passive: true });
    el.addEventListener("pointerdown", prend);
    el.addEventListener("touchstart", prend, { passive: true });
    el.addEventListener("touchend", lache);
    el.addEventListener("pointerup", lache);
    el.addEventListener("wheel", roule, { passive: true });
    image = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(image);
      el.removeEventListener("scroll", surDefile);
      el.removeEventListener("pointerdown", prend);
      el.removeEventListener("touchstart", prend);
      el.removeEventListener("touchend", lache);
      el.removeEventListener("pointerup", lache);
      el.removeEventListener("wheel", roule);
    };
  }, [n]);

  if (!n) return null;
  return (
    <div ref={bande} className={cn("no-scrollbar overflow-hidden", className)}>
      {tour.map((q, k) => {
        const ici = pousse?.k === k ? pousse : null;
        const cache = k < n || k >= 2 * n; // copies de bord : hors du clavier et des lecteurs d'écran
        return (
          <div key={k} aria-hidden={cache} className="relative mx-auto my-5 aspect-square w-[58vw] max-w-72">
            {/* comme aux échecs : pendant qu'on pousse, un rond gris fin de chaque côté ; plus foncé quand on y est */}
            {ici?.tient &&
              ([-1, 1] as const).map((cote) => (
                <span
                  key={cote}
                  aria-hidden
                  className={cn(
                    "pointer-events-none absolute inset-0 rounded-full border transition-colors duration-200 animate-in fade-in",
                    cote < 0 ? "-translate-x-[60%]" : "translate-x-[60%]",
                    ici.loin && Math.sign(ici.dx) === cote ? "border-foreground/60" : "border-foreground/25"
                  )}
                >
                  {/* aperçu grisé et inversé du projet, « open » au centre */}
                  <Apercu p={q} k={cote < 0 ? 0 : 1} />
                </span>
              ))}
            {/* le titre, caché sous le rond */}
            <p className="absolute inset-[14%] grid place-content-center text-balance text-center">
              <span className="text-lg font-semibold leading-tight">{q.title}</span>
              {categories(q) && <span className="mt-1 text-xs text-muted-foreground">{categories(q)}</span>}
            </p>
            <Link
              href={`/projets/${q.slug}`}
              prefetch={false}
              aria-label={q.title}
              tabIndex={cache ? -1 : undefined}
              draggable={false}
              // glissé de côté au pouce, seul geste possible (la bande défile toute seule, pas au pouce : demande d'Augustin) : le rond suit, freiné, puis revient
              onPointerDown={(e) => {
                clearTimeout(retour.current);
                // le rond garde le pointeur même quand il sort du rond (souris) ; au doigt c'est déjà le cas
                e.currentTarget.setPointerCapture(e.pointerId);
                depart.current = { k, x: e.clientX };
                aGlisse.current = false;
              }}
              onPointerMove={(e) => {
                const d = depart.current;
                if (!d || d.k !== k) return;
                const dx = e.clientX - d.x;
                if (Math.abs(dx) > 8) aGlisse.current = true;
                // suit le pouce librement jusqu'à presque tout son diamètre (titre tout découvert), puis plus durement
                const w = e.currentTarget.offsetWidth * 0.95, a = Math.abs(dx);
                setPousse({ k, dx: Math.sign(dx) * (a < w ? a : w + (a - w) * 0.25), tient: true, loin: a >= w * (0.35 / 0.95) });
              }}
              onPointerUp={(e) => {
                const d = depart.current;
                depart.current = null;
                const dx = d?.k === k ? e.clientX - d.x : 0, w = e.currentTarget.offsetWidth;
                if (Math.abs(dx) >= w * 0.35) {
                  // glissé assez loin d'un côté : le rond sort de ce côté, puis le projet s'ouvre
                  setPousse({ k, dx: Math.sign(dx) * w * 1.3, tient: false });
                  retour.current = setTimeout(() => router.push(`/projets/${q.slug}`), 600);
                  return;
                }
                // lâché près de sa place : il revient sur son titre, rien ne s'ouvre
                setPousse((o) => (o ? { ...o, tient: false } : o));
                retour.current = setTimeout(() => setPousse(null), 1400);
              }}
              onPointerCancel={() => { depart.current = null; setPousse(null); }}
              // on n'entre qu'en glissant d'un côté : un toucher seul ne fait rien ; Entrée au clavier ouvre
              onClick={(e) => { if (aGlisse.current || e.detail !== 0) e.preventDefault(); }}
              style={ici ? { translate: `${ici.dx}px 0` } : undefined}
              className={cn(
                "absolute inset-0 block touch-none overflow-hidden rounded-full shadow-sm motion-reduce:transition-none",
                ici?.tient ? "transition-none" : "transition-[translate] duration-700",
                DOUX
              )}
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={q.cover.sm ?? q.cover.src} alt="" loading="lazy" decoding="async" draggable={false} style={cadreDe(q)} className="block size-full object-cover" />
              {/* rond poussé : l'image avec la main arrive depuis le bas (ou reste, en mode « les gens ») */}
              {q.hover && (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={q.hover.sm ?? q.hover.src}
                  alt=""
                  loading="lazy"
                  decoding="async"
                  draggable={false}
                  style={cadreDe(q)}
                  className={cn(
                    "pointer-events-none absolute inset-0 size-full object-cover transition-[clip-path] duration-500",
                    DOUX,
                    people || ici ? "[clip-path:circle(150%_at_50%_100%)]" : "[clip-path:circle(0%_at_50%_100%)]"
                  )}
                />
              )}
            </Link>
          </div>
        );
      })}
    </div>
  );
}
