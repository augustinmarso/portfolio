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
// petit tag en haut à droite des ronds du plateau : le premier thème, sauf « objet » (presque tous l'ont) : alors celui d'après
const petitTag = (p?: Project) => p?.text?.themes.find((t) => t !== "objet");
const DOUX = "ease-[cubic-bezier(0.22,1,0.36,1)]";

// sur une case libre où le rond peut aller : un aperçu de ce qu'il y a dedans, gris très pâle, en trame de petits ronds (pas inversé : en négatif, le fond blanc des photos se couvrait de points et cachait l'objet) ;
// GIF de l'intérieur du projet, choisis un à un pour bien rendre en points (apercus.json : fichier, brightness b, contrast c
// qui gardent le fond clair et font sortir l'objet) ; un par case libre ; « open » fin, sur une pastille claire
// trame : l'image floutée + une grille de points en dégradé, fondues en « screen » puis seuillées par un fort contraste ;
// plus l'endroit est sombre, plus le point est gros. multiply : le blanc disparaît sur le fond du site, il ne reste que des points gris pâles
const TRAME = { backgroundImage: "radial-gradient(circle, #000 0, #fff 4px)", backgroundSize: "4px 4px" };
function Apercu({ p, k, decale = 0 }: { p: Project; k: number; decale?: number }) {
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
      <span className="absolute inset-0 grid place-content-center" style={decale ? { translate: `${decale}% 0` } : undefined}><span className="rounded-full bg-background/85 px-2 py-px text-xs font-light tracking-wide text-foreground/80">open</span></span>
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

// indice après un clic : le rond glisse un peu vers chaque rond « open », puis revient, en boucle (le titre se découvre dessous) :
// on comprend qu'il faut le glisser pour entrer
// depuis : où le rond se tient (en fraction de sa largeur ; sur téléphone il s'est écarté à gauche)
function indice(el: HTMLElement | null | undefined, dirs: Direction[], depuis: [number, number] = [0, 0]) {
  if (!el || !dirs.length || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  const w = el.offsetWidth, a = w * 0.28, [bx, by] = [depuis[0] * w, depuis[1] * w];
  const doux = "cubic-bezier(0.45,0,0.55,1)";
  const repos = { translate: `${bx}px ${by}px`, easing: doux };
  const frames = dirs.flatMap((d) => {
    const [x, y] = DIRECTIONS[d];
    return [repos, { translate: `${bx + x * a}px ${by + y * a}px`, easing: doux }, repos];
  });
  return el.animate(frames, { duration: dirs.length * 1500, iterations: Infinity, delay: 300 });
}

const TOUCHES: Record<string, Direction> = { ArrowUp: "haut", ArrowDown: "bas", ArrowLeft: "gauche", ArrowRight: "droite" };

// deux ronds de plus que les projets : « am » (le logo du site), qu'on tire vers une page du site, une par direction,
// et « cercle », les couvertures en miniature qui tournent, qui mène à la vue cercle (un clic suffit)
const PAGES: Record<Direction, { href: string; label: string }> = {
  gauche: { href: "/cv", label: "cv" },
  droite: { href: "/pourquoi", label: "pourquoi" },
  haut: { href: "/processus", label: "processus" },
  bas: { href: "/contact", label: "contact" },
};
const VERS_CERCLE = "/?vue=cercle";
type Piece = { cle: string; titre: string; p?: Project; href: (d: Direction) => string };

// le cercle en miniature : un petit rond par projet sur un anneau qui tourne lentement
function MiniCercle({ projects }: { projects: Project[] }) {
  const n = projects.length;
  const cote = Math.min(15, ((2 * Math.PI * 38) / Math.max(n, 1)) * 0.85);
  return (
    <span className="absolute inset-0 bg-background">
      <span className="absolute inset-0 [animation:cercle-tourne_60s_linear_infinite] motion-reduce:[animation:none]">
        {projects.map((p, i) => {
          const a = (i / n) * 2 * Math.PI - Math.PI / 2;
          return (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              key={p.slug}
              src={p.cover.sm ?? p.cover.src}
              alt=""
              loading="lazy"
              decoding="async"
              draggable={false}
              style={{ ...cadreDe(p), width: `${cote}%`, left: `${50 + 38 * Math.cos(a)}%`, top: `${50 + 38 * Math.sin(a)}%` }}
              className="absolute aspect-square -translate-x-1/2 -translate-y-1/2 rounded-full object-cover"
            />
          );
        })}
      </span>
    </span>
  );
}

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
  // rond cliqué sans être tiré : ses ronds « open » restent autour (on clique l'un d'eux pour y aller) ; un clic ailleurs les efface
  const [montre, setMontre] = useState<number | null>(null);
  useEffect(() => {
    if (montre === null) return;
    const efface = (e: PointerEvent) => { if (!(e.target as Element).closest?.("[data-cible]")) setMontre(null); };
    document.addEventListener("pointerdown", efface);
    return () => document.removeEventListener("pointerdown", efface);
  }, [montre]);
  const n = projects.length;
  const AM = n; // les projets d'abord, puis « am » et « cercle »
  const pieces: Piece[] = [
    ...projects.map((p) => ({ cle: p.slug, titre: p.title, p, href: () => `/projets/${p.slug}` })),
    { cle: "am", titre: "augustin marsollier", href: (d: Direction) => PAGES[d].href },
    { cle: "cercle", titre: "cercle", href: () => VERS_CERCLE },
  ];
  const m = pieces.length;
  const router = useRouter();

  useEffect(() => {
    const z = zone.current;
    if (!z) return;
    const ro = new ResizeObserver(() => {
      if (!z.clientWidth || !z.clientHeight) return;
      const { cols, rows } = grille(m, z.clientWidth / z.clientHeight);
      setEtat((o) => {
        if (o && o.cols === cols && o.rows === rows && o.cases.length === m) return o;
        // « am » part du milieu (ses quatre pages à portée), les autres au hasard sur les cases restantes
        const centre = Math.floor(rows / 2) * cols + Math.floor(cols / 2);
        const autres = depart(m - 1, cols * rows - 1).map((c) => (c >= centre ? c + 1 : c));
        return { cols, rows, cases: relu(cols, rows, m) ?? [...autres.slice(0, AM), centre, ...autres.slice(AM)] };
      });
    });
    ro.observe(z);
    return () => ro.disconnect();
  }, [m, AM]);

  // où ce rond peut aller : « am » vers toute case voisine dans la grille (même si la file devant est pleine : la page s'ouvre sans pousser),
  // les autres seulement s'il reste une case vide avant le bord
  const peut = (i: number, d: Direction) => {
    if (!etat) return false;
    if (i !== AM) return deplace(etat.cases, etat.cols, etat.rows, i, d) !== etat.cases;
    const [dx, dy] = DIRECTIONS[d];
    const col = (etat.cases[i] % etat.cols) + dx, row = Math.floor(etat.cases[i] / etat.cols) + dy;
    return col >= 0 && row >= 0 && col < etat.cols && row < etat.rows;
  };

  // sens du glissé une fois assez loin pour pousser (un tiers de rond), sinon null
  const sens = (dx: number, dy: number, w: number): Direction | null =>
    Math.max(Math.abs(dx), Math.abs(dy)) < w * 0.35 ? null : Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? "droite" : "gauche") : dy > 0 ? "bas" : "haut";

  // comme aux échecs : pendant qu'on tire un rond, un rond gris fin avec « open » marque chaque case où il peut aller (plus foncé : celle visée)
  const source = tire ?? (montre !== null ? { i: montre } : null); // le rond tiré, sinon le rond cliqué
  const fixe = !tire && montre !== null; // ronds « open » laissés après un clic : au-dessus des voisins, cliquables
  const cibles =
    source && etat
      ? (Object.keys(DIRECTIONS) as Direction[]).flatMap((dir) => {
          if (!peut(source.i, dir)) return [];
          const [dx, dy] = DIRECTIONS[dir];
          const c = etat.cases[source.i];
          const col = (c % etat.cols) + dx, row = Math.floor(c / etat.cols) + dy;
          return [{ dir, col, row, libre: !etat.cases.includes(row * etat.cols + col) }];
        })
      : [];
  const vise = tire ? sens(tire.dx, tire.dy, tire.w) : null;
  // le rond cliqué glisse un peu, tout seul, vers ses ronds « open »
  const versOpen = fixe ? cibles.map((c) => c.dir).join(",") : "";
  useEffect(() => {
    if (montre === null || !versOpen) return;
    const an = indice(zone.current?.querySelector<HTMLElement>(`[data-piece="${montre}"]`), versOpen.split(",") as Direction[]);
    return () => an?.cancel();
  }, [montre, versOpen]);

  const bouge = (i: number, dir: Direction) => {
    if (!etat) return;
    setChoisie(pieces[i].cle);
    setEtat({ ...etat, cases: deplace(etat.cases, etat.cols, etat.rows, i, dir) });
  };
  // aller dans une direction : le rond avance (en poussant), puis le projet ou la page s'ouvre une fois arrivé (transition de 500 ms)
  const va = (i: number, dir: Direction) => {
    if (i === AM && !peut(i, dir)) return;
    setMontre(null);
    bouge(i, dir);
    ouverture.current = setTimeout(() => router.push(pieces[i].href(dir)), 560);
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
          onClick={(e) => {
            if (e.target === e.currentTarget) setChoisie(null);
            // clic sur un rond « open » laissé après un clic : le rond y va
            const d = (e.target as Element).closest("[data-cible]")?.getAttribute("data-cible") as Direction | undefined;
            if (d && montre !== null) va(montre, d);
          }}
          style={{ width: `min(100cqw, calc(100cqh * ${etat.cols / etat.rows}))`, aspectRatio: `${etat.cols} / ${etat.rows}` }}
        >
          {source && cibles.map(({ dir, col, row, libre }, k) => {
            const [ux, uy] = DIRECTIONS[dir];
            const dessus = fixe || source.i === AM; // au-dessus du rond voisin, pour qu'on lise « open » ou la page même sur une case prise
            const bord = cn(
              "absolute rounded-full border transition-colors duration-200",
              // ils arrivent du rond cliqué, en grandissant
              "animate-in fade-in zoom-in-50 duration-300 ease-out",
              vise === dir ? "border-foreground/60" : "border-foreground/25",
              fixe && "pointer-events-auto cursor-pointer hover:border-foreground/60"
            );
            return (
              <span
                key={dir}
                aria-hidden
                className={cn("pointer-events-none absolute left-0 top-0", dessus && "z-30")}
                style={{ width: `${100 / etat.cols}%`, height: `${100 / etat.rows}%`, transform: `translate(${col * 100}%, ${row * 100}%)` }}
              >
                {libre && pieces[source.i].p ? (
                  // case libre : aperçu du projet, à la taille du rond
                  <span data-cible={fixe ? dir : undefined} className={cn(bord, "inset-[13%]")} style={{ "--tw-enter-translate-x": `${-ux * 100}%`, "--tw-enter-translate-y": `${-uy * 100}%` } as React.CSSProperties}>
                    <Apercu p={pieces[source.i].p!} k={k} />
                  </span>
                ) : (
                  // « am » : le nom de la page à la place de « open »
                  <span
                    data-cible={fixe ? dir : undefined}
                    className={cn(bord, "inset-[7%] grid place-content-center text-sm font-light tracking-wide text-foreground/30")}
                    style={{ "--tw-enter-translate-x": `${-ux * 100}%`, "--tw-enter-translate-y": `${-uy * 100}%` } as React.CSSProperties}
                  >
                    {dessus ? <span className="rounded-full bg-background/85 px-2 py-px text-foreground/80">{source.i === AM ? PAGES[dir].label : "open"}</span> : "open"}
                  </span>
                )}
              </span>
            );
          })}
          {pieces.map((piece, i) => {
            const p = piece.p;
            const cadre = p ? cadreDe(p) : undefined;
            const c = etat.cases[i];
            const col = c % etat.cols, row = Math.floor(c / etat.cols);
            const sel = choisie === piece.cle;
            const t = tire?.i === i ? tire : null;
            // le rond tiré suit le pointeur (comme sur téléphone), freiné : il découvre le titre caché dessous ;
            // lâché, il avance d'une case dans ce sens et pousse ceux qui sont devant lui
            // il suit le pointeur librement jusqu'à une case (le titre est alors tout découvert), puis plus durement
            const freine = (d: number, w: number) => Math.sign(d) * (Math.abs(d) < w ? Math.abs(d) : w + (Math.abs(d) - w) * 0.25);
            const suit = t ? { x: freine(t.dx, t.w), y: freine(t.dy, t.w) } : null;
            // les directions où ce rond peut être poussé (case vide avant le bord)
            const possibles = (Object.keys(DIRECTIONS) as Direction[]).filter((d) => peut(i, d));
            return (
              <div
                key={piece.cle}
                className={cn(
                  "group absolute left-0 top-0 transition-transform duration-500 hover:z-10 focus-within:z-10 motion-reduce:transition-none",
                  DOUX,
                  sel && "z-20 hover:z-20 focus-within:z-20"
                )}
                style={{ width: `${100 / etat.cols}%`, height: `${100 / etat.rows}%`, transform: `translate(${col * 100}%, ${row * 100}%)` }}
              >
                {/* le titre seul, au milieu, caché sous le rond (comme sur téléphone) */}
                <Link
                  href={piece.href("gauche")}
                  prefetch={false}
                  tabIndex={-1}
                  className={cn(
                    "pointer-events-none absolute inset-[6%] grid place-content-center text-balance text-center text-sm font-semibold leading-tight",
                    // un carré dépasse d'un rond dans les coins : le titre n'apparaît que quand on tire le rond
                    "transition-opacity duration-300",
                    t || montre === i ? "opacity-100" : "opacity-0"
                  )}
                >
                  {piece.titre}
                </Link>
                <button
                  type="button"
                  data-piece={i}
                  aria-pressed={sel}
                  aria-label={
                    i === AM
                      ? "augustin marsollier : le glisser à gauche pour le cv, à droite pour pourquoi, en haut pour processus, en bas pour contact (au clavier : les flèches)"
                      : p
                      ? `${p.title} : le glisser d'un côté pour le pousser et ouvrir le projet (au clavier : flèches pour pousser, Entrée pour ouvrir)`
                      : "cercle : cliquer pour voir tous les projets en cercle"
                  }
                  onClick={(e) => {
                    if (aGlisse.current) { aGlisse.current = false; return; }
                    // on n'entre qu'en glissant le rond d'un côté : un clic de souris ne fait rien ; Entrée au clavier ouvre
                    // (« cercle » : un clic suffit ; « am » : seulement en glissant, une page par direction)
                    if (!p && i !== AM) router.push(VERS_CERCLE);
                    else if (p && e.detail === 0) router.push(piece.href("droite"));
                  }}
                  onKeyDown={(e) => {
                    const d = TOUCHES[e.key];
                    if (d && i === AM) { e.preventDefault(); if (peut(i, d)) { bouge(i, d); ouverture.current = setTimeout(() => router.push(PAGES[d].href), 560); } }
                    else if (d) { e.preventDefault(); bouge(i, d); }
                    else if (e.key === "Escape") { setChoisie(null); setMontre(null); }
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
                    // « cercle » : un simple clic (lâché sur place) ouvre la vue cercle
                    if (!dir && !p && i !== AM) router.push(VERS_CERCLE);
                    // simple clic : ses ronds « open » restent autour
                    else if (!dir) setMontre(i);
                    else va(i, dir);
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
                  {!p ? (
                    i === AM ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={asset("/icon.svg")} alt="" draggable={false} className="block size-full" />
                    ) : (
                      <MiniCercle projects={projects} />
                    )
                  ) : (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={p.cover.sm ?? p.cover.src} alt="" decoding="async" draggable={false} style={cadre} className="block size-full object-cover" />
                  )}
                  {/* même survol que sur l'index : l'autre image de la paire (avec ou sans la personne) */}
                  {p?.hover && (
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
                {/* le tag du projet (petitTag), petit, en haut à droite sur le bord du rond (caché quand le rond bouge) ; il mène à l'arborescence, ce tag choisi */}
                {petitTag(p) && (
                  <Link
                    href={`/?vue=arborescence&theme=${encodeURIComponent(petitTag(p)!)}`}
                    prefetch={false}
                    tabIndex={-1}
                    className={cn(
                      "absolute left-[76%] top-[24%] z-10 -translate-x-1/2 -translate-y-1/2 whitespace-nowrap rounded-full bg-background/90 px-1.5 py-px text-[10px] leading-tight text-muted-foreground shadow-sm transition-opacity duration-300 hover:text-foreground",
                      t || montre === i ? "pointer-events-none opacity-0" : "opacity-100"
                    )}
                  >
                    {petitTag(p)}
                  </Link>
                )}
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

// téléphone : écart du rond touché (fraction de sa largeur), pour qu'on voie le rond « open » de droite, sinon coupé par le bord de l'écran
const ECART = 0.38;

function Bande({ projects, people, className }: { projects: Project[]; people: boolean; className?: string }) {
  const bande = useRef<HTMLDivElement>(null);
  // les projets, avec « am » en tête (on le voit en arrivant) et « cercle » au milieu
  const moitie = Math.ceil(projects.length / 2);
  const versProjet = (p: Project): Piece => ({ cle: p.slug, titre: p.title, p, href: () => `/projets/${p.slug}` });
  const liste: Piece[] = [
    { cle: "am", titre: "augustin marsollier", href: (d) => PAGES[d].href },
    ...projects.slice(0, moitie).map(versProjet),
    { cle: "cercle", titre: "cercle", href: () => VERS_CERCLE },
    ...projects.slice(moitie).map(versProjet),
  ];
  const n = liste.length;
  // la liste est posée trois fois : on défile dans celle du milieu et on saute d'une longueur aux bords (bande sans fin)
  const tour = [...liste, ...liste, ...liste];
  // rond poussé par le pouce (de côté ; « am » aussi vers le haut ou le bas) : son titre, caché dessous, apparaît
  const [pousse, setPousse] = useState<{ k: number; dx: number; dy: number; tient: boolean; vise?: Direction | null } | null>(null);
  const depart = useRef<{ k: number; x: number; y: number } | null>(null);
  const aGlisse = useRef(false);
  const retour = useRef<ReturnType<typeof setTimeout>>(undefined);
  const router = useRouter();
  useEffect(() => () => clearTimeout(retour.current), []);
  // rond touché sans être glissé : son rond « open » reste à côté (on le touche pour y aller) ; toucher ailleurs l'efface
  const [montre, setMontre] = useState<number | null>(null);
  useEffect(() => {
    if (montre === null) return;
    const efface = (e: PointerEvent) => {
      if ((e.target as Element).closest?.("[data-cible]")) return;
      setMontre(null);
      setPousse((o) => (o && !o.tient ? null : o)); // le rond écarté revient sur son titre
    };
    document.addEventListener("pointerdown", efface);
    const an = indice(bande.current?.querySelector<HTMLElement>(`[data-piece="${montre}"]`), tour[montre].cle === "am" ? ["droite", "haut", "bas"] : ["droite"], [-ECART, 0]);
    return () => { document.removeEventListener("pointerdown", efface); an?.cancel(); };
  }, [montre]); // eslint-disable-line react-hooks/exhaustive-deps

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

  if (!projects.length) return null;
  // sens du glissé une fois assez loin (un tiers de rond) : de côté pour tous ; « am » aussi en haut ou en bas, ses quatre pages
  const sensBande = (dx: number, dy: number, w: number, quatre: boolean): Direction | null =>
    quatre && Math.abs(dy) > Math.abs(dx)
      ? Math.abs(dy) < w * 0.35 ? null : dy > 0 ? "bas" : "haut"
      : Math.abs(dx) < w * 0.35 ? null : dx > 0 ? "droite" : "gauche";
  return (
    <div
      ref={bande}
      className={cn("no-scrollbar overflow-hidden", className)}
      // toucher le rond « open » laissé à côté : le rond sort de ce côté, puis le projet (ou la page) s'ouvre
      onClick={(e) => {
        const c = (e.target as Element).closest("[data-cible]") as HTMLElement | null;
        if (!c || montre === null) return;
        const dir = c.dataset.cible as Direction, [ux, uy] = DIRECTIONS[dir], w = c.offsetWidth;
        setMontre(null);
        setPousse({ k: montre, dx: ux * w * 1.3, dy: uy * w * 1.3, tient: false });
        retour.current = setTimeout(() => router.push(tour[montre].href(dir)), 600);
      }}
    >
      {tour.map((q, k) => {
        const ici = pousse?.k === k ? pousse : null;
        const fixe = montre === k && !ici?.tient; // rond « open » laissé après un toucher
        const cache = k < n || k >= 2 * n; // copies de bord : hors du clavier et des lecteurs d'écran
        const am = q.cle === "am";
        const p = q.p;
        return (
          <div key={k} aria-hidden={cache} className={cn("relative mx-auto my-5 aspect-square w-[58vw] max-w-72", (ici || montre === k) && "z-10")}>
            {/* comme aux échecs : pendant qu'on pousse ou après un toucher, un seul rond « open », du côté où l'on glisse (à droite après un toucher) ;
                « am » : ses quatre pages, de chaque côté, dessus et dessous ; plus foncé quand on y est */}
            {(ici?.tient || fixe) &&
              // (après un toucher, le rond s'est écarté à gauche : « am » montre alors pourquoi, processus et contact ; cv reste sous le rond)
              (am ? (fixe ? (["droite", "haut", "bas"] as Direction[]) : (Object.keys(PAGES) as Direction[])) : ([ici?.tient && ici.dx < 0 ? "gauche" : "droite"] as Direction[])).map((dir) => {
                const [ux, uy] = DIRECTIONS[dir];
                return (
                  <span
                    key={dir}
                    aria-hidden
                    data-cible={fixe ? dir : undefined}
                    style={{ translate: `${ux * 60}% ${uy * 60}%`, "--tw-enter-translate-x": `${-ux * 60}%`, "--tw-enter-translate-y": `${-uy * 60}%` } as React.CSSProperties}
                    className={cn(
                      "pointer-events-none absolute inset-0 rounded-full border transition-colors duration-200 animate-in fade-in zoom-in-75 ease-out",
                      ici?.vise === dir ? "border-foreground/60" : "border-foreground/25",
                      fixe && "pointer-events-auto cursor-pointer"
                    )}
                  >
                    {p ? (
                      // aperçu du projet en trame, « open » rapproché du rond (sinon coupé au bord de l'écran)
                      <Apercu p={p} k={dir === "gauche" ? 0 : 1} decale={-ux * 30} />
                    ) : (
                      // « am » : le nom de la page ; « cercle » : open (rapproché du rond, pour ne pas être coupé au bord de l'écran)
                      <span className="absolute inset-0 grid place-content-center" style={{ translate: `${-ux * 30}% ${-uy * 30}%` }}>
                        <span className="rounded-full bg-background/85 px-2 py-px text-xs font-light tracking-wide text-foreground/80">{am ? PAGES[dir].label : "open"}</span>
                      </span>
                    )}
                  </span>
                );
              })}
            {/* le titre, caché sous le rond */}
            <p className="absolute inset-[14%] grid place-content-center text-balance text-center">
              <span className="text-lg font-semibold leading-tight">{q.titre}</span>
              {p && categories(p) && <span className="mt-1 text-xs text-muted-foreground">{categories(p)}</span>}
            </p>
            <Link
              href={q.href("gauche")}
              prefetch={false}
              aria-label={
                am
                  ? "augustin marsollier : le glisser à gauche pour le cv, à droite pour pourquoi, en haut pour processus, en bas pour contact"
                  : p
                  ? q.titre
                  : "cercle : toucher pour voir tous les projets en cercle"
              }
              tabIndex={cache ? -1 : undefined}
              data-piece={k}
              draggable={false}
              // glissé au pouce, seul geste possible (la bande défile toute seule, pas au pouce : demande d'Augustin) : le rond suit, freiné, puis revient
              onPointerDown={(e) => {
                clearTimeout(retour.current);
                // le rond garde le pointeur même quand il sort du rond (souris) ; au doigt c'est déjà le cas
                e.currentTarget.setPointerCapture(e.pointerId);
                depart.current = { k, x: e.clientX, y: e.clientY };
                aGlisse.current = false;
              }}
              onPointerMove={(e) => {
                const d = depart.current;
                if (!d || d.k !== k) return;
                let dx = e.clientX - d.x, dy = am ? e.clientY - d.y : 0;
                if (Math.abs(dy) > Math.abs(dx)) dx = 0; else dy = 0; // un seul sens à la fois
                if (Math.max(Math.abs(dx), Math.abs(dy)) > 8) aGlisse.current = true;
                // suit le pouce librement jusqu'à presque tout son diamètre (titre tout découvert), puis plus durement
                const w = e.currentTarget.offsetWidth, l = w * 0.95;
                const freine = (v: number) => Math.sign(v) * (Math.abs(v) < l ? Math.abs(v) : l + (Math.abs(v) - l) * 0.25);
                setPousse({ k, dx: freine(dx), dy: freine(dy), tient: true, vise: sensBande(dx, dy, w, am) });
              }}
              onPointerUp={(e) => {
                const d = depart.current;
                depart.current = null;
                const w = e.currentTarget.offsetWidth;
                const dir = d?.k === k ? sensBande(e.clientX - d.x, am ? e.clientY - d.y : 0, w, am) : null;
                if (dir) {
                  // glissé assez loin : le rond sort de ce côté, puis le projet (ou la page) s'ouvre
                  const [ux, uy] = DIRECTIONS[dir];
                  setPousse({ k, dx: ux * w * 1.3, dy: uy * w * 1.3, tient: false });
                  retour.current = setTimeout(() => router.push(q.href(dir)), 600);
                  return;
                }
                // « cercle » : un simple toucher ouvre la vue cercle
                if (q.cle === "cercle" && !aGlisse.current) { router.push(VERS_CERCLE); return; }
                // simple toucher : le rond s'écarte à gauche et y reste, son titre et le rond « open » de droite apparaissent
                if (!aGlisse.current) { setMontre(k); setPousse({ k, dx: -ECART * w, dy: 0, tient: false }); return; }
                // lâché près de sa place : il revient sur son titre, rien ne s'ouvre
                setPousse((o) => (o ? { ...o, tient: false } : o));
                retour.current = setTimeout(() => setPousse(null), 1400);
              }}
              onPointerCancel={() => { depart.current = null; setPousse(null); }}
              // on n'entre qu'en glissant : un toucher seul ne fait rien (sauf « cercle », plus haut) ; Entrée au clavier ouvre
              onClick={(e) => { if (aGlisse.current || e.detail !== 0) e.preventDefault(); }}
              style={ici ? { translate: `${ici.dx}px ${ici.dy}px` } : undefined}
              className={cn(
                "absolute inset-0 block touch-none overflow-hidden rounded-full shadow-sm motion-reduce:transition-none",
                ici?.tient ? "transition-none" : "transition-[translate] duration-700",
                DOUX
              )}
            >
              {!p ? (
                am ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={asset("/icon.svg")} alt="" draggable={false} className="block size-full" />
                ) : (
                  <MiniCercle projects={projects} />
                )
              ) : (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={p.cover.sm ?? p.cover.src} alt="" loading="lazy" decoding="async" draggable={false} style={cadreDe(p)} className="block size-full object-cover" />
              )}
              {/* rond poussé : l'image avec la main arrive depuis le bas (ou reste, en mode « les gens ») */}
              {p?.hover && (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={p.hover.sm ?? p.hover.src}
                  alt=""
                  loading="lazy"
                  decoding="async"
                  draggable={false}
                  style={cadreDe(p)}
                  className={cn(
                    "pointer-events-none absolute inset-0 size-full object-cover transition-[clip-path] duration-500",
                    DOUX,
                    people || ici ? "[clip-path:circle(150%_at_50%_100%)]" : "[clip-path:circle(0%_at_50%_100%)]"
                  )}
                />
              )}
            </Link>
            {/* le tag du projet (petitTag), petit, en haut à droite sur le bord du rond (caché quand le rond bouge) */}
            {petitTag(p) && (
              <Link
                href={`/?vue=arborescence&theme=${encodeURIComponent(petitTag(p)!)}`}
                prefetch={false}
                tabIndex={-1}
                className={cn(
                  "absolute left-[85%] top-[15%] -translate-x-1/2 -translate-y-1/2 whitespace-nowrap rounded-full bg-background/90 px-2 py-px text-xs leading-tight text-muted-foreground shadow-sm transition-opacity duration-300",
                  ici || montre === k ? "pointer-events-none opacity-0" : "opacity-100"
                )}
              >
                {petitTag(p)}
              </Link>
            )}
          </div>
        );
      })}
    </div>
  );
}
