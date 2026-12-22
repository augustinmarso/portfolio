"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { Play } from "lucide-react";
import { useRouter } from "next/navigation";
import { asset, viewIndices, type Project } from "@/lib/projects";
import { DIRECTIONS, deplace, depart, grille, resserre, separe, type Direction } from "@/lib/plateau";
import { cn } from "@/lib/utils";
import { loc, t, type Lang } from "@/lib/i18n";
import { useLang } from "@/lib/use-lang";
import { pageCv } from "@/lib/pages";
import { TousLesProjets } from "@/components/tous-les-projets";
import { ToutesLesVideos } from "@/components/toutes-les-videos";
// même recadrage carré que le cercle (scripts/cadrage-carre.py)
import cadrage from "@/data/cadrage.json";
// aperçus des cases libres : 4 petits GIF par projet (public/projects/<slug>/apercu-k.gif), avec leur lumière ;
// un extrait par vidéo du projet, puis un tour de l'objet rendu dans Blender, sinon une photo dont le cadre tourne ; jamais deux fois la même image
// (scripts : C:/claude/3d/_captures-portfolio/scripts/apercus_trame.py, apercus_tours_lot.py puis apercus_gifs.py)
import apercus from "@/data/apercus.json";

const cadreDe = (p: Project) => ({ objectPosition: (cadrage as Record<string, string>)[p.slug] });
const categories = (p: Project, lang: Lang) => p.text?.themes?.map((x) => t(lang, x)).join(" · ");
// petit tag en haut à droite des ronds du plateau : le premier thème, sauf « objet » (presque tous l'ont) : alors celui d'après
const DOUX = "ease-[cubic-bezier(0.22,1,0.36,1)]";
// glissé des ronds poussés : part en douceur, arrive en douceur (pas de saut au départ)
const GLISSE = "ease-[cubic-bezier(0.65,0,0.35,1)]";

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
// Téléphone : une longue bande verticale de ronds qu'on fait défiler au pouce ; le titre de chaque projet
// est caché sous son rond, on le découvre en poussant le rond de côté.
// people : comme sur l'index, l'image avec la personne par défaut et l'objet seul au survol.
export function Plateau({ projects, people = false, tag = null, className }: { projects: Project[]; people?: boolean; tag?: string | null; className?: string }) {
  const [telephone, setTelephone] = useState(false);
  useEffect(() => {
    const mq = window.matchMedia("(max-width: 639px)");
    const maj = () => setTelephone(mq.matches);
    maj();
    mq.addEventListener("change", maj);
    return () => mq.removeEventListener("change", maj);
  }, []);
  // ronds « tout voir » (tous les projets en grand) et « vidéos » (le bento), par-dessus le plateau ; le retour du navigateur les ferme
  // (l'état de Next est gardé dans l'entrée ajoutée, sinon il recharge la page)
  const [vue, setVue] = useState<Vue | null>(null);
  const ouvre = (v: Vue) => { window.history.pushState({ ...window.history.state, vue: v }, ""); setVue(v); };
  useEffect(() => {
    if (!vue) return;
    const ferme = () => setVue(null);
    window.addEventListener("popstate", ferme);
    return () => window.removeEventListener("popstate", ferme);
  }, [vue]);
  return (
    <>
      {telephone ? (
        <Bande projects={projects} people={people} onVideos={() => ouvre("videos")} className={className} />
      ) : (
        <Grille projects={projects} people={people} tag={tag} onVue={ouvre} className={className} />
      )}
      {vue === "tout" && <TousLesProjets projects={projects} onClose={() => window.history.back()} />}
      {vue === "videos" && <ToutesLesVideos projects={projects} onClose={() => window.history.back()} />}
    </>
  );
}

const AVEC_VIDEOS: boolean = false; // rond « vidéos » masqué pour l'instant (demande d'Augustin) ; true le remet
// le rond « vidéos » : un bouton lecture, seulement au trait (demande d'Augustin)
const RondVideo = () => (
  <span className="grid size-full place-content-center rounded-full border-[3px] border-foreground bg-background text-foreground">
    <Play aria-hidden strokeWidth={3} className="[&_*]:[vector-effect:non-scaling-stroke] size-[clamp(1.75rem,3vw,3.5rem)] translate-x-[8%] max-sm:size-14" />
  </span>
);

// le rond « tout voir » : un petit rond par projet sur un anneau qui tourne lentement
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
      <span className="absolute inset-0 grid place-content-center text-[clamp(10px,1.1vw,14px)] font-semibold leading-tight">{t(useLang(), "tout voir")}</span>
    </span>
  );
}

// place des ronds gardée pendant la visite (sessionStorage), une par taille de grille :
// une fenêtre un moment plus petite n'efface pas l'ordre de la grande
// aide : la première des deux cases du mode d'emploi ; vague : retard (ms) de chaque rond quand la grille change de taille
type Etat = { cols: number; rows: number; cases: number[]; aide: number; vague?: number[] };
const cle = (cols: number, rows: number) => `plateau-v8-${cols}x${rows}`; // v8 : deux cases de plus gardées libres pour la ligne « stage »
const relu = (cols: number, rows: number, n: number): Pick<Etat, "cases" | "aide"> | null => {
  try {
    const lu = JSON.parse(sessionStorage.getItem(cle(cols, rows)) ?? "null") as Pick<Etat, "cases" | "aide"> | null;
    return lu?.cases?.length === n && Number.isInteger(lu.aide) ? { cases: lu.cases, aide: lu.aide } : null;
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

// le mode d'emploi du plateau, en deux bouts courts posés sur des cases réservées
const AIDE = ["tire un rond d'un côté", "il pousse les autres, le projet s'ouvre"];

const TOUCHES: Record<string, Direction> = { ArrowUp: "haut", ArrowDown: "bas", ArrowLeft: "gauche", ArrowRight: "droite" };

// un rond de plus que les projets : « am » (le logo du site), qu'on tire vers une page du site, une par direction
const PAGES: Record<Direction, { href: string; label: string }> = {
  gauche: { href: "/cv", label: "cv" },
  // processus et pourquoi masquées pour l'instant : à droite le cv, en haut contact (avant : "/pourquoi" et "/processus")
  droite: { href: "/cv", label: "cv" },
  haut: { href: "/contact", label: "contact" },
  bas: { href: "/contact", label: "contact" },
};
type Vue = "tout" | "videos"; // ce qu'un rond ouvre par-dessus le plateau
type Piece = { cle: string; titre: string; p?: Project; href: (d: Direction) => string };

// Placement tiré au hasard : « am » (dernière pastille) au milieu, ses quatre pages à portée ; « tout voir » (l'avant-dernière)
// dans le coin en haut à gauche, loin de « am » (demande d'Augustin) ; le mode d'emploi sur deux cases côte à côte,
// ni celle de « am » ni le coin ; les autres ronds ailleurs (ils pourront le recouvrir ensuite)
// la ligne « stage recherché » : deux autres cases côte à côte, déduites de la place du mode d'emploi
// (même hasard, rien de plus à garder en mémoire) ; -1 : pas de place
const stageDe = (aide: number, cols: number, rows: number) => {
  const centre = Math.floor(rows / 2) * cols + Math.floor(cols / 2);
  const paires = Array.from({ length: cols * rows }, (_, c) => c).filter((c) => c % cols < cols - 1 && c !== centre && c + 1 !== centre && c !== 0 && Math.abs(c - aide) > 1);
  return paires.length ? paires[(aide * 7 + 3) % paires.length] : -1;
};

function tirage(cols: number, rows: number, m: number) {
  const centre = Math.floor(rows / 2) * cols + Math.floor(cols / 2), coin = 0;
  const toutes = Array.from({ length: cols * rows }, (_, c) => c);
  const paires = toutes.filter((c) => c % cols < cols - 1 && c !== centre && c + 1 !== centre && c !== coin);
  const aide = paires[Math.floor(Math.random() * paires.length)];
  const stage = stageDe(aide, cols, rows);
  const sansAide = toutes.filter((c) => c !== centre && c !== coin && c !== aide && c !== aide + 1);
  const sansStage = sansAide.filter((c) => c !== stage && c !== stage + 1);
  const libres = sansStage.length >= m - 2 ? sansStage : sansAide; // grille trop pleine : les ronds peuvent couvrir la ligne « stage »
  const autres = depart(m - 2, libres.length).map((k) => libres[k]);
  return { aide, cases: [...autres, coin, centre] };
}

// tag : catégorie choisie à côté de l'interrupteur ; ses ronds vont à gauche et grossissent, les autres vont à droite
function Grille({ projects, people, tag, onVue, className }: { projects: Project[]; people: boolean; tag: string | null; onVue: (v: Vue) => void; className?: string }) {
  const zone = useRef<HTMLDivElement>(null);
  // la grille dépend de la forme de l'écran : calculée dans le navigateur, refaite si l'écran change de forme
  const [etat, setEtat] = useState<Etat | null>(null);
  useEffect(() => {
    if (etat) try { sessionStorage.setItem(cle(etat.cols, etat.rows), JSON.stringify({ cases: etat.cases, aide: etat.aide })); } catch {}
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
  const lang = useLang();
  const tr = (fr: string) => t(lang, fr);
  const n = projects.length;
  const VIDEOS = AVEC_VIDEOS ? n : -1, TOUT = AVEC_VIDEOS ? n + 1 : n, AM = TOUT + 1; // les projets d'abord, puis « vidéos », « tout voir » et « am » (tirage() compte sur cet ordre)
  const pieces: Piece[] = [
    ...projects.map((p) => ({ cle: p.slug, titre: p.title, p, href: () => loc(lang, `/projets/${p.slug}`) })),
    ...(AVEC_VIDEOS ? [{ cle: "videos", titre: tr("vidéos"), href: () => loc(lang, "/") }] : []),
    { cle: "tout", titre: tr("tous les projets"), href: () => loc(lang, "/") },
    { cle: "am", titre: "augustin marsollier", href: (d: Direction) => loc(lang, PAGES[d].href) },
  ];
  const vueDe = (i: number): Vue | null => (i === TOUT ? "tout" : i === VIDEOS ? "videos" : null);
  const m = pieces.length;
  const router = useRouter();

  // tag choisi : ses ronds glissent à gauche, les autres à droite, l'un après l'autre ; tag enlevé : chacun retourne à sa place d'avant
  // (réglé pendant l'affichage, au changement de tag, comme le recommande React pour un état qui suit une prop)
  const [tagVu, setTagVu] = useState<string | null>(null);
  const [avant, setAvant] = useState<Etat | null>(null);
  if (etat && tag !== tagVu) {
    setTagVu(tag);
    const vers = (cases: number[]) => {
      const ordre = cases.map((_, k) => k).filter((k) => cases[k] !== etat.cases[k]);
      const vague = etat.cases.map((_, k) => Math.max(0, ordre.indexOf(k)) * 25);
      setEtat({ cols: etat.cols, rows: etat.rows, aide: etat.aide, cases, vague });
    };
    if (tag) {
      if (!avant) setAvant(etat);
      vers(separe(etat.cases, pieces.map((q) => !!q.p?.text?.themes?.includes(tag)), etat.cols, etat.rows)); // les ronds peuvent recouvrir le mode d'emploi
    } else if (avant) {
      setAvant(null);
      if (avant.cols === etat.cols && avant.rows === etat.rows) vers(avant.cases); // la grille a changé de taille entre-temps : on les laisse
    }
  }

  // clic sur le nom « augustin marsollier » (en haut) : les ronds repartent au hasard, l'un après l'autre
  useEffect(() => {
    const melange = (e: MouseEvent) => {
      if (!(e.target as Element).closest?.("[data-melange]")) return;
      setAvant(null); // le tag choisi est enlevé en même temps (accueil) : pas de retour aux places d'avant
      setEtat((o) => o && { cols: o.cols, rows: o.rows, ...tirage(o.cols, o.rows, o.cases.length), vague: o.cases.map((_, k) => (k * 37) % 400) });
    };
    document.addEventListener("click", melange);
    return () => document.removeEventListener("click", melange);
  }, []);

  useEffect(() => {
    const z = zone.current;
    if (!z) return;
    const ro = new ResizeObserver(() => {
      if (!z.clientWidth || !z.clientHeight) return;
      const g = grille(m, z.clientWidth / z.clientHeight);
      const cols = g.cols + 1, rows = g.rows; // une colonne de plus, à droite (demande d'Augustin)
      setEtat((o) => {
        if (o && o.cols === cols && o.rows === rows && o.cases.length === m) return o;
        // la fenêtre change de taille : les ronds restent où ils sont, ceux qui tombent dehors rentrent en poussant les autres de proche en proche ;
        // ils partent l'un après l'autre depuis la droite (effet papillon)
        if (o && o.cases.length === m) {
          const cases = resserre(o.cases, o.cols, cols, rows);
          const vague = cases.map((c, k) => (c % cols === o.cases[k] % o.cols && Math.floor(c / cols) === Math.floor(o.cases[k] / o.cols) ? 0 : (cols - 1 - (c % cols)) * 70));
          // le mode d'emploi garde sa place, ramené dans la grille si elle a rétréci
          const aide = Math.min(Math.floor(o.aide / o.cols), rows - 1) * cols + Math.min(o.aide % o.cols, cols - 2);
          return { cols, rows, cases, aide, vague };
        }
        const lu = relu(cols, rows, m);
        if (lu) return { cols, rows, ...lu };
        return { cols, rows, ...tirage(cols, rows, m) };
      });
    });
    ro.observe(z);
    return () => ro.disconnect();
  }, [m]);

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
    const cases = deplace(etat.cases, etat.cols, etat.rows, i, dir);
    // les ronds poussés partent l'un après l'autre, comme des dominos : le premier tout de suite, les suivants 60 ms plus tard chacun
    const [x0, y0] = [etat.cases[i] % etat.cols, Math.floor(etat.cases[i] / etat.cols)];
    const vague = etat.cases.map((c, k) => (k === i || c === cases[k] ? 0 : (Math.abs((c % etat.cols) - x0) + Math.abs(Math.floor(c / etat.cols) - y0) - 1) * 60));
    setEtat({ cols: etat.cols, rows: etat.rows, aide: etat.aide, cases, vague });
  };
  // aller dans une direction : le rond avance (en poussant), puis le projet ou la page s'ouvre une fois arrivé (transition de 500 ms)
  const va = (i: number, dir: Direction) => {
    if (i === AM && !peut(i, dir)) return;
    setMontre(null);
    bouge(i, dir);
    // « tout voir » ou « vidéos » poussé : il pousse les autres comme un projet, puis sa vue s'ouvre
    const v = vueDe(i);
    ouverture.current = setTimeout(() => {
      if (v) { ouverture.current = undefined; onVue(v); } else router.push(pieces[i].href(dir));
    }, 560);
  };

  const stage = etat ? stageDe(etat.aide, etat.cols, etat.rows) : -1;
  const offre = pageCv(lang).sections[0].items[0];
  return (
    <div
      ref={zone}
      // la grille collée au bord gauche (demande d'Augustin), centrée en hauteur
      className={cn("grid items-center justify-items-start [container-type:size]", className)}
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
          {/* le mode d'emploi, en deux lignes, sur ses deux cases tirées au hasard : libres au départ, un rond peut ensuite venir le recouvrir */}
          <span
            aria-hidden
            className="pointer-events-none absolute left-0 top-0 grid place-content-center gap-1 p-[2%] text-center text-sm font-semibold leading-tight text-muted-foreground"
            style={{ width: `${200 / etat.cols}%`, height: `${100 / etat.rows}%`, transform: `translate(${((etat.aide % etat.cols) * 100) / 2}%, ${Math.floor(etat.aide / etat.cols) * 100}%)` }}
          >
            {AIDE.map((txt) => <span key={txt} data-aide>{tr(txt)}</span>)}
          </span>
          {/* le stage recherché (première ligne de cv.json), posé de la même façon sur deux autres cases ; ses liens restent cliquables */}
          {stage >= 0 && (
            <span
              className="pointer-events-none absolute left-0 top-0 grid place-content-center gap-1 p-[2%] text-center text-sm font-semibold lowercase leading-tight text-muted-foreground"
              // deux lignes, pas plus (demande d'Augustin) : le texte rétrécit avec la grille pour tenir dans ses deux cases
              style={{ fontSize: `min(0.875rem, ${8.5 / etat.cols}cqw)`, width: `${200 / etat.cols}%`, height: `${100 / etat.rows}%`, transform: `translate(${((stage % etat.cols) * 100) / 2}%, ${Math.floor(stage / etat.cols) * 100}%)` }}
            >
              <span className="whitespace-nowrap">{offre.what} · {offre.when}</span>
              <span className="pointer-events-auto">
                <a href={asset("/CV-Augustin-Marsollier.pdf")} download className="underline underline-offset-4 hover:text-foreground">cv (pdf)</a> ·{" "}
                <Link href={loc(lang, "/contact")} className="underline underline-offset-4 hover:text-foreground">{tr("contact")}</Link>
              </span>
            </span>
          )}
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
                  <span data-cible={fixe ? dir : undefined} className={cn(bord, "inset-[7%]")} style={{ "--tw-enter-translate-x": `${-ux * 100}%`, "--tw-enter-translate-y": `${-uy * 100}%` } as React.CSSProperties}>
                    <Apercu p={pieces[source.i].p!} k={k} />
                  </span>
                ) : (
                  // « am » : le nom de la page à la place de « open »
                  <span
                    data-cible={fixe ? dir : undefined}
                    className={cn(bord, "inset-[7%] grid place-content-center text-sm font-light tracking-wide text-foreground/30")}
                    style={{ "--tw-enter-translate-x": `${-ux * 100}%`, "--tw-enter-translate-y": `${-uy * 100}%` } as React.CSSProperties}
                  >
                    {dessus ? <span className="rounded-full bg-background/85 px-2 py-px text-foreground/80">{source.i === AM ? tr(PAGES[dir].label) : "open"}</span> : "open"}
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
            const vu = tag ? !!p?.text?.themes?.includes(tag) : null; // null : aucun tag choisi
            const t = tire?.i === i ? tire : null;
            // le rond tiré suit le pointeur (comme sur téléphone), freiné : il découvre le titre caché dessous ;
            // lâché, il avance d'une case dans ce sens et pousse ceux qui sont devant lui
            // il suit le pointeur librement jusqu'à une case (le titre est alors tout découvert), puis plus durement
            const pas = t ? t.w / 0.86 : 0; // d'une case à la suivante (le rond fait 86 % de sa case)
            const borne = (d: number, dir: Direction) =>
              peut(i, dir) ? Math.sign(d) * Math.min(Math.abs(d), pas) : Math.sign(d) * Math.min(Math.abs(d) * 0.25, t!.w * 0.15);
            const suit = t
              ? Math.abs(t.dx) > Math.abs(t.dy)
                ? { x: borne(t.dx, t.dx > 0 ? "droite" : "gauche"), y: 0 }
                : { x: 0, y: borne(t.dy, t.dy > 0 ? "bas" : "haut") }
              : null;
            // les directions où ce rond peut être poussé (case vide avant le bord)
            const possibles = (Object.keys(DIRECTIONS) as Direction[]).filter((d) => peut(i, d));
            return (
              <div
                key={piece.cle}
                className={cn(
                  "group absolute left-0 top-0 transition-[transform,width,height] duration-500 hover:z-10 focus-within:z-10 motion-reduce:transition-none",
                  GLISSE,
                  vu && "z-10",
                  sel && "z-20 hover:z-20 focus-within:z-20"
                )}
                style={{ width: `${100 / etat.cols}%`, height: `${100 / etat.rows}%`, transform: `translate(${col * 100}%, ${row * 100}%)`, transitionDelay: `${etat.vague?.[i] ?? 0}ms` }}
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
                    i === TOUT
                      ? tr("tout voir : cliquer pour voir tous les projets en grand")
                      : i === VIDEOS
                      ? tr("vidéos : cliquer pour voir toutes les vidéos")
                      : !p
                      ? tr("augustin marsollier : le glisser à gauche ou à droite pour le cv, en haut ou en bas pour contact (au clavier : les flèches)")
                      : `${p.title} : ${tr("le glisser d'un côté pour le pousser et ouvrir le projet (au clavier : flèches pour pousser, Entrée pour ouvrir)")}`
                  }
                  onClick={(e) => {
                    if (aGlisse.current) { aGlisse.current = false; return; }
                    // on n'entre qu'en glissant le rond d'un côté : un clic de souris ne fait rien ; Entrée au clavier ouvre
                    // (« am » : seulement en glissant, une page par direction)
                    if (p && e.detail === 0) router.push(piece.href("droite"));
                    const v = vueDe(i);
                    if (v && e.detail === 0) onVue(v);
                  }}
                  onKeyDown={(e) => {
                    const d = TOUCHES[e.key];
                    if (d && i === AM) { e.preventDefault(); if (peut(i, d)) { bouge(i, d); ouverture.current = setTimeout(() => router.push(loc(lang, PAGES[d].href)), 560); } }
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
                    // simple clic : ses ronds « open » restent autour (« tout voir » et « vidéos » : un clic suffit, leur vue s'ouvre)
                    const v = vueDe(i);
                    if (!dir && v) onVue(v);
                    else if (!dir) setMontre(i);
                    else va(i, dir);
                  }}
                  onPointerCancel={() => { prise.current = null; setTire(null); }}
                  onPointerLeave={() => setSansFleches((k) => (k === i ? null : k))}
                  style={{
                    ...(suit && { translate: `${suit.x}px ${suit.y}px` }),
                    // tag choisi : ses ronds grossissent juste assez pour ne pas toucher leur voisin (86 % × 1,15 < une case) ; les autres ne changent pas
                    ...(vu && !t && { scale: 1.15 }),
                  }}
                  className={cn(
                    "absolute inset-[7%] cursor-pointer touch-none overflow-hidden rounded-full shadow-sm outline-offset-2 transition-[translate,opacity,scale,box-shadow] duration-[500ms,500ms,300ms,300ms] active:scale-95 group-hover:scale-110 motion-reduce:transition-none",
                    // déplacement : même courbe que le rond qui le porte (lâché, le rond tiré ne fait pas d'à-coup) ; survol et appui : départ vif, arrivée douce
                    "ease-[cubic-bezier(0.65,0,0.35,1),cubic-bezier(0.65,0,0.35,1),cubic-bezier(0.23,1,0.32,1),cubic-bezier(0.23,1,0.32,1)]",
                    t && "cursor-grabbing transition-none",
                    sel && "shadow-md"
                  )}
                >
                  {i === TOUT ? (
                    <MiniCercle projects={projects} />
                  ) : i === VIDEOS ? (
                    <RondVideo />
                  ) : !p ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={asset("/icon.svg")} alt="" draggable={false} className="block size-full" />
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
                {/* au survol : de toutes petites flèches très fines et grises, dehors, juste au bord du rond, du côté de chaque case où il peut aller ;
                    elles arrivent en glissant vers l'extérieur (même boîte que le rond, qui grossit de 10 % au survol) */}
                {!t && sansFleches !== i && (
                  <span aria-hidden className="pointer-events-none absolute inset-[7%]">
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

function Bande({ projects, people, onVideos, className }: { projects: Project[]; people: boolean; onVideos: () => void; className?: string }) {
  const bande = useRef<HTMLDivElement>(null);
  // les projets seuls (pas de « tout voir » sur téléphone : demande d'Augustin)
  const lang = useLang();
  const liste: Piece[] = projects.map((p): Piece => ({ cle: p.slug, titre: p.title, p, href: () => loc(lang, `/projets/${p.slug}`) }));
  // le rond « vidéos » en troisième : visible dès l'arrivée ; un toucher suffit pour l'ouvrir
  if (AVEC_VIDEOS) liste.splice(2, 0, { cle: "videos", titre: t(lang, "vidéos"), href: () => loc(lang, "/") });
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
    const an = indice(bande.current?.querySelector<HTMLElement>(`[data-piece="${montre}"]`), tour[montre].cle === "am" ? ["droite", "haut", "bas"] : ["droite"]);
    return () => { document.removeEventListener("pointerdown", efface); an?.cancel(); };
  }, [montre]); // eslint-disable-line react-hooks/exhaustive-deps

  // la bande prend toute la hauteur libre sous l'en-tête fixe et descend jusqu'en bas de l'écran, sans bande blanche
  // (demande d'Augustin) ; la hauteur de l'en-tête change avec la largeur de l'écran, d'où la mesure
  const [cadre, setCadre] = useState<{ top: number; bottom: number } | null>(null);
  useEffect(() => {
    const haut = document.querySelector<HTMLElement>("header > .fixed");
    if (!haut) return;
    const maj = () => setCadre({ top: haut.getBoundingClientRect().bottom, bottom: 0 });
    maj();
    const ro = new ResizeObserver(maj);
    ro.observe(haut);
    window.addEventListener("resize", maj);
    return () => { ro.disconnect(); window.removeEventListener("resize", maj); };
  }, []);

  useEffect(() => {
    const el = bande.current;
    if (!el || n < 2) return;
    const pas = () => (el.children[1] as HTMLElement).offsetTop - (el.children[0] as HTMLElement).offsetTop;
    el.scrollTop = n * pas(); // au début de la liste du milieu
    // la bande ne bouge qu'au pouce (plus de montée automatique : demande d'Augustin)
    const surDefile = () => {
      const longueur = n * pas();
      // shortcut: le saut d'une longueur peut faire un petit à-coup pendant l'élan du pouce sur iOS ; à revoir si ça se voit
      if (el.scrollTop < longueur * 0.5) el.scrollTop += longueur;
      else if (el.scrollTop > longueur * 1.5) el.scrollTop -= longueur;
    };
    el.addEventListener("scroll", surDefile, { passive: true });
    return () => el.removeEventListener("scroll", surDefile);
  }, [n]);

  if (!projects.length) return null;
  // sens du glissé une fois assez loin (un tiers de rond) : vers la droite seulement (ronds calés à gauche : demande d'Augustin) ;
  // « am » aussi en haut ou en bas
  const sensBande = (dx: number, dy: number, w: number, quatre: boolean): Direction | null =>
    quatre && Math.abs(dy) > Math.abs(dx)
      ? Math.abs(dy) < w * 0.35 ? null : dy > 0 ? "bas" : "haut"
      : dx < w * 0.35 ? null : "droite";
  return (
    <div
      ref={bande}
      className={cn("no-scrollbar overflow-y-auto overscroll-contain", className)}
      style={cadre ?? undefined}
      // toucher le rond « open » laissé à côté : le rond va s'y poser, puis le projet (ou la page) s'ouvre
      onClick={(e) => {
        const c = (e.target as Element).closest("[data-cible]") as HTMLElement | null;
        if (!c || montre === null) return;
        const dir = c.dataset.cible as Direction, [ux, uy] = DIRECTIONS[dir], w = c.offsetWidth;
        setMontre(null);
        setPousse({ k: montre, dx: ux * w * 0.9, dy: uy * w * 0.6, tient: false }); // pas plus loin que le rond « open » (demande d'Augustin)
        retour.current = setTimeout(() => router.push(tour[montre].href(dir)), 600);
      }}
    >
      {tour.map((q, k) => {
        const ici = pousse?.k === k ? pousse : null;
        const fixe = montre === k && !ici?.tient; // rond « open » laissé après un toucher
        const cache = k < n || k >= 2 * n; // copies de bord : hors du clavier et des lecteurs d'écran
        const am = q.cle === "am", video = q.cle === "videos";
        const p = q.p;
        return (
          <div key={k} aria-hidden={cache} className={cn("relative my-5 aspect-square w-[44vw] max-w-60", (ici || montre === k) && "z-10")}>
            {/* comme aux échecs : pendant qu'on pousse ou après un toucher, un seul rond « open », à droite, juste à côté du rond ;
                « am » : pourquoi à droite, processus dessus, contact dessous (cv est dans l'en-tête) ; plus foncé quand on y est */}
            {(ici?.tient || fixe) &&
              ((am ? ["droite", "haut", "bas"] : ["droite"]) as Direction[]).map((dir) => {
                const [ux, uy] = DIRECTIONS[dir];
                return (
                  <span
                    key={dir}
                    aria-hidden
                    data-cible={fixe ? dir : undefined}
                    style={{ translate: `${ux * 90}% ${uy * 60}%`, "--tw-enter-translate-x": `${-ux * 90}%`, "--tw-enter-translate-y": `${-uy * 60}%` } as React.CSSProperties}
                    className={cn(
                      "pointer-events-none absolute inset-0 rounded-full border transition-colors duration-200 animate-in fade-in zoom-in-75 ease-out",
                      ici?.vise === dir ? "border-foreground/60" : "border-foreground/25",
                      fixe && "pointer-events-auto cursor-pointer"
                    )}
                  >
                    {p ? (
                      // aperçu du projet en trame, « open » au milieu (le rond « open » tient dans l'écran, à côté du rond)
                      <Apercu p={p} k={1} />
                    ) : (
                      // « am » : le nom de la page (rapproché du rond en haut et en bas, pour ne pas être coupé au bord de l'écran)
                      <span className="absolute inset-0 grid place-content-center" style={{ translate: `0 ${-uy * 30}%` }}>
                        <span className="rounded-full bg-background/85 px-2 py-px text-xs font-light tracking-wide text-foreground/80">{video ? "open" : t(lang, PAGES[dir].label)}</span>
                      </span>
                    )}
                  </span>
                );
              })}
            {/* le titre, caché sous le rond */}
            <p className="absolute inset-[14%] grid place-content-center text-balance text-center">
              <span className="text-lg font-semibold leading-tight">{q.titre}</span>
              {p && categories(p, lang) && <span className="mt-1 text-xs text-muted-foreground">{categories(p, lang)}</span>}
            </p>
            <Link
              href={q.href("gauche")}
              prefetch={false}
              aria-label={
                am
                  ? t(lang, "augustin marsollier : le glisser à droite pour le cv, en haut ou en bas pour contact")
                  : video
                  ? t(lang, "vidéos : cliquer pour voir toutes les vidéos")
                  : q.titre
              }
              tabIndex={cache ? -1 : undefined}
              data-piece={k}
              draggable={false}
              // glissé de côté au pouce : le rond suit, freiné, puis revient ; glissé vers le haut ou le bas, la bande défile (sauf sur « am », qui a ses pages en haut et en bas)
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
                dx = Math.max(0, dx); // vers la droite seulement
                if (Math.max(Math.abs(dx), Math.abs(dy)) > 8) aGlisse.current = true;
                // suit le pouce librement jusqu'à presque tout son diamètre (titre tout découvert), puis plus durement
                // il s'arrête pile sur le rond « open » (90 % de sa largeur à droite, 60 % en haut ou en bas)
                const w = e.currentTarget.offsetWidth;
                const freine = (v: number) => Math.sign(v) * Math.min(Math.abs(v), w * (dy ? 0.6 : 0.9));
                setPousse({ k, dx: freine(dx), dy: freine(dy), tient: true, vise: sensBande(dx, dy, w, am) });
              }}
              onPointerUp={(e) => {
                const d = depart.current;
                depart.current = null;
                const w = e.currentTarget.offsetWidth;
                const dir = d?.k === k ? sensBande(e.clientX - d.x, am ? e.clientY - d.y : 0, w, am) : null;
                if (dir) {
                  // glissé assez loin : le rond va se poser dans le rond « open », puis le projet (ou la page) s'ouvre
                  const [ux, uy] = DIRECTIONS[dir];
                  setPousse({ k, dx: ux * w * 0.9, dy: uy * w * 0.6, tient: false }); // il s'arrête dans le rond « open », pas plus loin
                  retour.current = setTimeout(() => { if (video) { setPousse(null); onVideos(); } else router.push(q.href(dir)); }, 600);
                  return;
                }
                // simple toucher : le rond « open » apparaît à droite, le rond y glisse un peu en boucle et découvre son titre
                if (!aGlisse.current && video) { onVideos(); return; }
                if (!aGlisse.current) { setMontre(k); setPousse({ k, dx: 0, dy: 0, tient: false }); return; }
                // lâché près de sa place : il revient sur son titre, rien ne s'ouvre
                setPousse((o) => (o ? { ...o, tient: false } : o));
                retour.current = setTimeout(() => setPousse(null), 1400);
              }}
              onPointerCancel={() => { depart.current = null; setPousse(null); }}
              // on n'entre qu'en glissant : un toucher seul ne fait rien ; Entrée au clavier ouvre
              onClick={(e) => { if (aGlisse.current || e.detail !== 0 || video) e.preventDefault(); if (video && e.detail === 0) onVideos(); }}
              style={ici ? { translate: `${ici.dx}px ${ici.dy}px` } : undefined}
              className={cn(
                "absolute inset-0 block overflow-hidden rounded-full shadow-sm motion-reduce:transition-none",
                am ? "touch-none" : "touch-pan-y",
                ici?.tient ? "transition-none" : "transition-[translate] duration-700",
                DOUX
              )}
            >
              {video ? (
                <RondVideo />
              ) : !p ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={asset("/icon.svg")} alt="" draggable={false} className="block size-full" />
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
          </div>
        );
      })}
    </div>
  );
}
