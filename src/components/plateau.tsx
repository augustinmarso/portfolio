"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import type { Project } from "@/lib/projects";
import { deplace, depart, grille, type Direction } from "@/lib/plateau";
import { cn } from "@/lib/utils";
// même recadrage carré que le cercle (scripts/cadrage-carre.py)
import cadrage from "@/data/cadrage.json";

const cadreDe = (p: Project) => ({ objectPosition: (cadrage as Record<string, string>)[p.slug] });
const categories = (p: Project) => p.text?.themes?.join(" · ");
const DOUX = "ease-[cubic-bezier(0.22,1,0.36,1)]";

// Ordinateur : plateau de jeu, chaque projet est un rond posé sur une grille (placés au hasard à chaque arrivée).
// Un clic choisit un rond ; une flèche, les flèches du clavier ou un glissé le déplacent d'une case dans cette
// direction, en poussant ceux qui sont devant lui. Sous le rond choisi : titre et catégorie ; un 2e clic ouvre le projet.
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

const FLECHES: { dir: Direction; signe: string; place: string }[] = [
  { dir: "haut", signe: "↑", place: "left-1/2 top-0 -translate-x-1/2" },
  { dir: "bas", signe: "↓", place: "bottom-0 left-1/2 -translate-x-1/2" },
  { dir: "gauche", signe: "←", place: "left-0 top-1/2 -translate-y-1/2" },
  { dir: "droite", signe: "→", place: "right-0 top-1/2 -translate-y-1/2" },
];
const TOUCHES: Record<string, Direction> = { ArrowUp: "haut", ArrowDown: "bas", ArrowLeft: "gauche", ArrowRight: "droite" };

function Grille({ projects, people, className }: { projects: Project[]; people: boolean; className?: string }) {
  const zone = useRef<HTMLDivElement>(null);
  // la grille dépend de la forme de l'écran : calculée dans le navigateur, refaite si l'écran change de forme
  const [etat, setEtat] = useState<{ cols: number; rows: number; cases: number[] } | null>(null);
  const [choisie, setChoisie] = useState<string | null>(null);
  // glissé en cours sur un rond : il suit un peu le pointeur
  const [tire, setTire] = useState<{ i: number; x: number; y: number; dx: number; dy: number } | null>(null);
  const aGlisse = useRef(false); // un glissé vient de déplacer un rond : le clic qui suit ne compte pas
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
        return { cols, rows, cases: depart(n, cols * rows) };
      });
    });
    ro.observe(z);
    return () => ro.disconnect();
  }, [n]);

  const bouge = (i: number, dir: Direction) => {
    if (!etat) return;
    setChoisie(projects[i].slug);
    setEtat({ ...etat, cases: deplace(etat.cases, etat.cols, etat.rows, i, dir) });
  };
  const peut = (i: number, dir: Direction) => !!etat && deplace(etat.cases, etat.cols, etat.rows, i, dir) !== etat.cases;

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
          {projects.map((p, i) => {
            const cadre = cadreDe(p);
            const c = etat.cases[i];
            const col = c % etat.cols, row = Math.floor(c / etat.cols);
            const sel = choisie === p.slug;
            const t = tire?.i === i ? tire : null;
            // le rond suit le pointeur, freiné : au plus un tiers de rond
            const suit = t ? { x: Math.max(-30, Math.min(30, t.dx * 0.4)), y: Math.max(-30, Math.min(30, t.dy * 0.4)) } : null;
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
                <button
                  type="button"
                  aria-pressed={sel}
                  aria-label={sel ? `Ouvrir le projet ${p.title}` : `Choisir le rond ${p.title} (les flèches le déplacent)`}
                  onClick={() => {
                    if (aGlisse.current) { aGlisse.current = false; return; }
                    if (sel) router.push(`/projets/${p.slug}`);
                    else setChoisie(p.slug);
                  }}
                  onKeyDown={(e) => {
                    if (TOUCHES[e.key]) { e.preventDefault(); bouge(i, TOUCHES[e.key]); }
                    else if (e.key === "Escape") setChoisie(null);
                  }}
                  onPointerDown={(e) => {
                    if (e.button !== 0) return;
                    e.currentTarget.setPointerCapture(e.pointerId);
                    setTire({ i, x: e.clientX, y: e.clientY, dx: 0, dy: 0 });
                  }}
                  onPointerMove={(e) => { if (t) setTire({ ...t, dx: e.clientX - t.x, dy: e.clientY - t.y }); }}
                  onPointerUp={() => {
                    if (!t) return;
                    setTire(null);
                    if (Math.max(Math.abs(t.dx), Math.abs(t.dy)) < 18) return; // simple clic
                    aGlisse.current = true;
                    bouge(i, Math.abs(t.dx) > Math.abs(t.dy) ? (t.dx > 0 ? "droite" : "gauche") : t.dy > 0 ? "bas" : "haut");
                  }}
                  onPointerCancel={() => setTire(null)}
                  style={suit ? { translate: `${suit.x}px ${suit.y}px` } : undefined}
                  className={cn(
                    "absolute inset-[13%] cursor-pointer touch-none overflow-hidden rounded-full shadow-sm outline-offset-2 transition-[translate,scale,box-shadow] duration-500 active:scale-95 group-hover:scale-110 motion-reduce:transition-none",
                    DOUX,
                    t && "cursor-grabbing transition-none",
                    sel && "scale-110 shadow-md ring-2 ring-foreground ring-offset-2 ring-offset-background"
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

                {/* flèches autour du rond choisi ; grisées quand rien ne peut bouger dans ce sens */}
                {FLECHES.map(({ dir, signe, place }) => (
                  <button
                    key={dir}
                    type="button"
                    tabIndex={sel ? 0 : -1}
                    aria-hidden={!sel}
                    aria-label={`Déplacer ${p.title} vers ${dir === "haut" ? "le haut" : dir === "bas" ? "le bas" : `la ${dir}`}`}
                    disabled={!sel || !peut(i, dir)}
                    onClick={() => bouge(i, dir)}
                    className={cn(
                      "absolute grid size-6 place-items-center rounded-full bg-background text-sm font-semibold leading-none shadow-sm transition-[opacity,scale] duration-300 hover:bg-foreground hover:text-background disabled:cursor-default disabled:hover:bg-background disabled:hover:text-foreground",
                      DOUX,
                      place,
                      sel ? "scale-100 opacity-100 disabled:opacity-25" : "pointer-events-none scale-50 opacity-0"
                    )}
                  >
                    {signe}
                  </button>
                ))}

                <Link
                  href={`/projets/${p.slug}`}
                  prefetch={false}
                  className={cn(
                    "pointer-events-none absolute z-10 whitespace-nowrap bg-background px-1.5 py-0.5 text-center text-xs font-semibold opacity-0 transition-[opacity,translate] duration-300 hover:underline group-hover:pointer-events-auto group-hover:opacity-100 group-focus-within:pointer-events-auto group-focus-within:opacity-100",
                    DOUX,
                    // le nom reste dans l'écran : calé à gauche ou à droite sur les bords, au-dessus sur la dernière rangée
                    col === 0 ? "left-0" : col === etat.cols - 1 ? "right-0" : "left-1/2 -translate-x-1/2",
                    row === etat.rows - 1 ? "bottom-[100%] translate-y-1" : "top-[100%] -translate-y-1",
                    sel && "pointer-events-auto translate-y-0 opacity-100"
                  )}
                >
                  {p.title} →
                  {categories(p) && <span className="block font-normal text-muted-foreground">{categories(p)}</span>}
                </Link>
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
  const [pousse, setPousse] = useState<{ k: number; dx: number; tient: boolean } | null>(null);
  const depart = useRef<{ k: number; x: number } | null>(null);
  const aGlisse = useRef(false);
  const retour = useRef<ReturnType<typeof setTimeout>>(undefined);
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
    <div ref={bande} className={cn("no-scrollbar overflow-y-auto overflow-x-hidden", className)}>
      {tour.map((q, k) => {
        const ici = pousse?.k === k ? pousse : null;
        const cache = k < n || k >= 2 * n; // copies de bord : hors du clavier et des lecteurs d'écran
        return (
          <div key={k} aria-hidden={cache} className="relative mx-auto my-5 aspect-square w-[58vw] max-w-72">
            {/* le titre, caché sous le rond */}
            <p className="absolute inset-[14%] grid place-content-center text-balance text-center">
              <span className="text-base font-semibold leading-tight">{q.title}</span>
              {categories(q) && <span className="mt-1 text-xs text-muted-foreground">{categories(q)}</span>}
            </p>
            <Link
              href={`/projets/${q.slug}`}
              prefetch={false}
              aria-label={q.title}
              tabIndex={cache ? -1 : undefined}
              draggable={false}
              // glissé de côté au pouce (le défilement vertical reste au navigateur) : le rond suit, freiné, puis revient
              onPointerDown={(e) => {
                clearTimeout(retour.current);
                depart.current = { k, x: e.clientX };
                aGlisse.current = false;
              }}
              onPointerMove={(e) => {
                const d = depart.current;
                if (!d || d.k !== k) return;
                const dx = e.clientX - d.x;
                if (Math.abs(dx) > 8) aGlisse.current = true;
                // freiné au-delà de la moitié : on voit le titre sans perdre le rond
                const w = e.currentTarget.offsetWidth, lim = w * 0.85;
                setPousse({ k, dx: Math.sign(dx) * Math.min(lim, Math.abs(dx) * (Math.abs(dx) > w / 2 ? 0.8 : 1)), tient: true });
              }}
              onPointerUp={() => {
                depart.current = null;
                setPousse((o) => (o ? { ...o, tient: false } : o));
                retour.current = setTimeout(() => setPousse(null), 1400);
              }}
              onPointerCancel={() => { depart.current = null; setPousse(null); }}
              onClick={(e) => { if (aGlisse.current) e.preventDefault(); }}
              style={ici ? { translate: `${ici.dx}px 0` } : undefined}
              className={cn(
                "absolute inset-0 block touch-pan-y overflow-hidden rounded-full shadow-sm motion-reduce:transition-none",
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
