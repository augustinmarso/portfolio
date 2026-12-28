"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { pageCv } from "@/lib/pages";
import { asset, type Project } from "@/lib/projects";
import { BoutonsTags, tagsDe } from "@/components/boutons-tags";
import { HAUTEUR, LARGEUR, Trex, type Cactus, type Etat } from "@/lib/trex";
import { loc, t, type Lang } from "@/lib/i18n";
import { useLang } from "@/lib/use-lang";
import { cn } from "@/lib/utils";
// taille de chaque projet détouré, en unités du jeu (images : public/projects/<slug>/dino.webp) ; un projet absent d'ici ne joue pas
import tailles from "@/data/dino.json";
// versions HD des couvertures, même image que la miniature
import rondsHd from "@/data/ronds-hd.json";
// la même image encore plus grande (1 600 à 2 304 px), quand elle existe sur la page du projet
import carreHd from "@/data/carre-hd.json";
// en pleine page : une photo du projet recoupée autour de son point intéressant, la couleur des textes posés dessus ;
// au téléphone, une autre photo, verticale (scripts/centrer-accueil.py)
import pleinePage from "@/data/pleine-page.json";

const hd = (p: Project) => {
  const f = ({ ...rondsHd, ...carreHd } as Record<string, string>)[p.slug];
  return f ? asset(`/projects/${p.slug}/${f}`) : p.cover.src;
};

// La nuit, les couleurs de la vue s'inversent (celles du jour sont celles du site, noir sur blanc).
const NUIT = "--background:#000;--foreground:#dfdedb;--muted-foreground:#a09c97;--border:#3c4043";

// typo du jeu (celle du score), pour le jeu et ses textes ; l'en-tête et le carré gardent la Scoutie du site
const POLICE = '"Press Start 2P",monospace';
const ENTREE = 700; // ms entre le choc et l'entrée dans le projet : à peine le temps de lire son nom

// Vue d'accueil « dinosaure » : en haut, le jeu et la mise en page de Chrome sans connexion, où chaque cactus est un projet
// détouré ; foncer dedans donne son nom. En dessous, un très grand carré où les projets se suivent quand on descend.
export function Dinosaure({ projects }: { projects: Project[] }) {
  const lang = useLang();
  const page = useRef<HTMLDivElement>(null);
  const [nuit, setNuit] = useState(false);
  return (
    <>
      {nuit && <style>{`html:root:root{${NUIT}}`}</style>}
      <div ref={page} tabIndex={-1} className="fixed inset-0 snap-y snap-proximity overflow-y-auto overflow-x-hidden overscroll-contain [@media(hover:none)]:snap-mandatory lg:[@media(min-aspect-ratio:7/5)]:snap-none bg-background text-foreground outline-none transition-colors duration-1000 [container-type:size] [--menu:3rem] sm:[--menu:52px]">
        <Jeu projects={projects} lang={lang} page={page} onNuit={setNuit} />
        <Carre projects={projects} lang={lang} page={page} />
      </div>
    </>
  );
}

function Jeu({ projects, lang, page, onNuit }: { projects: Project[]; lang: Lang; page: React.RefObject<HTMLDivElement | null>; onNuit: (n: boolean) => void }) {
  const zone = useRef<HTMLElement>(null);
  const toile = useRef<HTMLCanvasElement>(null);
  const jeu = useRef<Trex | null>(null);
  const [etat, setEtat] = useState<Etat>("attente");
  const [touche, setTouche] = useState<string | null>(null);
  const [largeur, setL] = useState(LARGEUR);
  const cactus = useMemo<Cactus[]>(
    () => projects.flatMap((p) => {
      const d = (tailles as Record<string, number[]>)[p.slug];
      return d ? [{ slug: p.slug, src: asset(`/projects/${p.slug}/dino.webp`), w: d[0], h: d[1] }] : [];
    }),
    [projects]
  );
  const depart = useRef(cactus);

  useEffect(() => {
    const g = new Trex(toile.current!, asset(""), depart.current, { etat: (e, x) => { setEtat(e); setTouche(x); }, nuit: onNuit });
    jeu.current = g;
    page.current?.focus({ preventScroll: true });

    // taille d'origine de Chrome : 600 de large au plus, sans agrandissement
    const mesure = () => {
      const el = zone.current;
      if (!el) return;
      const st = getComputedStyle(el), large = el.clientWidth - parseFloat(st.paddingLeft) - parseFloat(st.paddingRight);
      const l = Math.min(LARGEUR, Math.floor(large));
      g.taille(l, window.devicePixelRatio || 1);
      setL(l);
    };
    const ro = new ResizeObserver(mesure);
    ro.observe(zone.current!);

    let visible = true;
    const io = new IntersectionObserver(([e]) => { visible = e.intersectionRatio >= 0.5; if (!visible) g.pause(); }, { root: page.current, threshold: [0, 0.5, 1] });
    io.observe(zone.current!);

    const bas = (e: KeyboardEvent) => {
      if (!visible || e.ctrlKey || e.metaKey || e.altKey) return;
      // un bouton ou un lien choisi au clavier garde ses touches, sauf en pleine partie
      if (g.etat !== "jeu" && (e.target as Element).closest?.("a,button,input,textarea,[role=slider]")) return;
      const saut = e.code === "Space" || e.code === "ArrowUp";
      if (saut || (e.code === "Enter" && g.etat === "perdu")) { e.preventDefault(); if (!e.repeat || g.etat === "jeu") g.saute(); }
      else if (e.code === "ArrowDown" && g.etat === "jeu") { e.preventDefault(); g.baisse(true); }
    };
    const haut = (e: KeyboardEvent) => {
      if (e.code === "Space" || e.code === "ArrowUp") g.lache();
      else if (e.code === "ArrowDown") g.baisse(false);
    };
    const pause = () => g.pause();
    const cache = () => { if (document.hidden) g.pause(); };
    const reprend = () => { if (visible) g.reprend(); };
    window.addEventListener("keydown", bas);
    window.addEventListener("keyup", haut);
    window.addEventListener("blur", pause);
    window.addEventListener("focus", reprend);
    document.addEventListener("visibilitychange", cache);
    return () => {
      window.removeEventListener("keydown", bas);
      window.removeEventListener("keyup", haut);
      window.removeEventListener("blur", pause);
      window.removeEventListener("focus", reprend);
      document.removeEventListener("visibilitychange", cache);
      ro.disconnect();
      io.disconnect();
      g.detruit();
      jeu.current = null;
    };
  }, [onNuit, page]);

  useEffect(() => { jeu.current?.charge(cactus); }, [cactus]);

  // Perdu sur un projet : on y entre tout seul peu après. Rejouer, cliquer, défiler vers le carré ou naviguer au clavier (Tab) l'annule.
  const router = useRouter();
  useEffect(() => {
    if (etat !== "perdu" || !touche) return;
    const el = page.current, url = loc(lang, `/projets/${touche}`);
    router.prefetch(url);
    const arret = () => clearTimeout(minuteur);
    const tab = (e: KeyboardEvent) => { if (e.key === "Tab") arret(); };
    const minuteur = setTimeout(() => router.push(url), ENTREE);
    el?.addEventListener("scroll", arret);
    el?.addEventListener("pointerdown", arret);
    window.addEventListener("keydown", tab);
    return () => {
      arret();
      el?.removeEventListener("scroll", arret);
      el?.removeEventListener("pointerdown", arret);
      window.removeEventListener("keydown", tab);
    };
  }, [etat, touche, lang, page, router]);

  const lance = etat !== "attente";
  const p = projects.find((x) => x.slug === touche);
  return (
    <section
      ref={zone}
      aria-label={t(lang, "Jeu du dinosaure : chaque cactus est un projet")}
      // au doigt : pendant la partie, toucher n'importe où fait sauter ; sinon la page défile normalement
      onPointerDown={(e) => { if (etat === "jeu" && e.button === 0) jeu.current?.saute(); }}
      onPointerUp={() => jeu.current?.lache()}
      // un clic n'importe où autour du jeu le lance (ou relance), sauf sur un lien ou un bouton ; le carré des projets est en dehors
      onClick={(e) => { if (etat !== "jeu" && !(e.target as Element).closest("a,button") && window.getSelection()?.isCollapsed !== false) jeu.current?.saute(); }}
      className={cn("flex snap-start min-h-[max(28rem,calc(100%-6rem))] cursor-pointer flex-col items-center overflow-hidden px-4 pt-[calc(var(--menu)+1.75rem)] sm:px-20 sm:pt-[calc(var(--menu)+2.25rem)]", etat === "jeu" && "touch-none select-none")}
      style={{ fontFamily: POLICE, fontSynthesis: "none" }} // hauteur : la mention du stage, les catégories et le haut du grand carré dépassent en bas de l'écran
    >
      <canvas
        ref={toile}
        role="img"
        aria-label={t(lang, "Dinosaure en pixels qui court et saute par-dessus les projets")}
        className="shrink-0"
        style={{ width: largeur, height: HAUTEUR }}
      />
      {etat === "perdu" ? (
        // la place du titre de la page : le nom du projet percuté
        <div role="status" className="w-full pt-5" style={{ maxWidth: largeur }}>
          <h2 className="text-balance text-[clamp(1.5rem,5vw,2.25rem)] font-medium leading-tight">{p ? p.title : t(lang, "Un ptérodactyle !")}</h2>
          <div className="mt-2 flex flex-wrap gap-x-8 text-sm">
            {p && (
              <Link href={loc(lang, `/projets/${p.slug}`)} className="py-2.5 underline underline-offset-[6px] hover:no-underline">
                {t(lang, "voir le projet")}
              </Link>
            )}
            <button type="button" onClick={() => jeu.current?.rejoue()} className="py-2.5 text-muted-foreground underline-offset-[6px] hover:text-foreground hover:underline">
              {t(lang, "rejouer")}
            </button>
          </div>
        </div>
      ) : (
        <div aria-hidden={lance} className={cn("w-full pt-1 text-[13px] leading-normal text-muted-foreground sm:pt-3 sm:text-[15px] sm:leading-relaxed transition-opacity duration-300", lance && "opacity-0")} style={{ maxWidth: largeur }}>
          {/* l'erreur de connexion de Chrome, tournée en invitation ; au téléphone, le titre et la consigne tiennent chacun sur une ligne (taille selon la largeur) */}
          <h2 className="mb-2 whitespace-nowrap text-[4.2vw] text-foreground sm:mb-3 sm:text-2xl">{t(lang, "Pas d'Internet ? Découvre mes projets")}</h2>
          <p className="mb-4 mt-2 text-xs sm:mb-7 sm:mt-3">ERR_INTERNET_DISCONNECTED</p>
          <p className="mb-4 text-balance text-foreground sm:mb-6">{t(lang, "Quand il n'y a plus de connexion, ça laisse de la place pour le jeu.")}</p>
          <h3 className="whitespace-nowrap text-foreground max-sm:text-[2.75vw]">
            <span className="[@media(hover:none)]:hidden">{t(lang, "Appuie sur espace pour jouer et découvrir mes projets")}</span>
            <span className="hidden [@media(hover:none)]:inline">{t(lang, "Tape sur le dinosaure pour jouer et découvrir mes projets")}</span>
          </h3>
        </div>
      )}
    </section>
  );
}

// Le projet ouvert est noté dans l'entrée de l'historique : au retour (navigateur, ou flèche de l'en-tête), le carré se remet dessus.
const note = (slug: string) => history.replaceState({ ...history.state, carre: slug }, "");

const gros = (p: Project) => (pleinePage as Record<string, { image: string; clair?: boolean; telClair?: boolean }>)[p.slug];
const LARGE = "(min-width: 1024px) and (min-aspect-ratio: 7/5)"; // les textes sont posés sur l'image ; sinon, image du téléphone
const grande = (p: Project, large: boolean) => { const g = gros(p); return g ? asset(`/projects/${p.slug}/${large ? g.image : "tel.webp"}`) : hd(p); };
const mini = (p: Project, large: boolean) => (gros(p) ? asset(`/projects/${p.slug}/${large ? "plein" : "tel"}-mini.webp`) : p.cover.src);

const pasDe = (el: HTMLElement, large: boolean, cran: number) => (large ? cran : el.clientHeight);

// La photo d'un projet, qui l'ouvre. Au doigt, la garder touchée donne le nom du projet (onTenu) et relâcher ne l'ouvre alors pas.
function Lien({ href, slug, className, onTenu, children }: { href: string; slug: string; className?: string; onTenu: (t: boolean) => void; children: React.ReactNode }) {
  const appui = useRef({ minuteur: 0, doigt: false, long: false });
  const lache = () => { clearTimeout(appui.current.minuteur); onTenu(false); };
  useEffect(() => { const a = appui.current; return () => clearTimeout(a.minuteur); }, []);
  return (
    <Link
      href={href}
      prefetch={false}
      aria-hidden
      tabIndex={-1}
      draggable={false}
      onPointerDown={(e) => {
        const a = appui.current;
        clearTimeout(a.minuteur);
        a.long = false; a.doigt = e.pointerType === "touch";
        if (a.doigt) a.minuteur = window.setTimeout(() => { a.long = true; onTenu(true); }, 250);
      }}
      onPointerEnter={(e) => { if (e.pointerType === "mouse") onTenu(true); }}
      onPointerLeave={lache}
      onPointerUp={(e) => { if (e.pointerType !== "mouse") lache(); }}
      onPointerCancel={lache} // le doigt fait défiler la page
      onContextMenu={(e) => { if (appui.current.doigt) e.preventDefault(); }} // pas de menu du lien par-dessus le nom
      onClick={(e) => { if (appui.current.long) { e.preventDefault(); appui.current.long = false; } else note(slug); }}
      className={cn("group relative block select-none overflow-hidden bg-foreground/5 outline-none [-webkit-touch-callout:none] group-has-[ol_:focus-visible]/carre:ring-2 group-has-[ol_:focus-visible]/carre:ring-inset group-has-[ol_:focus-visible]/carre:ring-foreground", className)}
    >
      {children}
    </Link>
  );
}

const ETIQUETTE = "font-mono text-[11px] uppercase leading-4 tracking-[0.06em]"; // les petits textes de la plaque

// Une grande image, de toute la largeur et de toute la hauteur de l'écran, centrée sur son point intéressant. En descendant, elle reste en place et change d'un coup :
// un cran de molette, un projet. Tous les textes sont ensemble en haut à droite, dans une plaque translucide, en blanc ou en noir selon la photo :
// le numéro, l'année, le titre et les thèmes, puis, à hauteur fixe, le stage et les catégories.
// Si l'écran est étroit (téléphone), on défile en plein écran : chaque projet occupe tout l'écran et un glissement du doigt passe au suivant ;
// la plaque reste en haut avec le stage et les catégories, et le titre s'y ajoute au survol ou, au doigt, tant qu'on le garde posé
// (relâcher n'ouvre alors pas le projet ; un toucher simple l'ouvre).
function Carre({ projects, lang, page }: { projects: Project[]; lang: Lang; page: React.RefObject<HTMLDivElement | null> }) {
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
  const n = range.length;
  const [large, setLarge] = useState(() => matchMedia(LARGE).matches);
  useEffect(() => {
    const m = matchMedia(LARGE), suit = () => setLarge(m.matches);
    m.addEventListener("change", suit);
    return () => m.removeEventListener("change", suit);
  }, []);
  // px à défiler pour changer d'image : un cran de molette ; au doigt un peu plus, pour ne pas en sauter ; écran étroit : un écran entier
  const [cran] = useState(() => (matchMedia("(hover: none)").matches ? 160 : 100));
  const [rang, setRang] = useState(0);
  const cur = Math.min(rang, n - 1), p = range[cur];

  // le menu du site reste caché, pour laisser tout l'écran au jeu et aux images : il n'arrive qu'à la toute fin, un cran après le dernier projet, ou sur lui si l'écran est étroit (ou au clavier)
  const [menu, setMenu] = useState(false);
  useEffect(() => {
    const el = page.current!;
    const suit = () => {
      const pas = pasDe(el, large, cran);
      const y = Math.max(0, Math.min(el.scrollHeight - el.clientHeight, el.scrollTop)), haut = zone.current!.offsetTop; // sans le rebond des téléphones
      setRang(Math.max(0, Math.min(n - 1, Math.round((y - haut) / pas))));
      setMenu(y > haut + (large ? n - 0.5 : n - 1.1) * pas);
    };
    el.addEventListener("scroll", suit, { passive: true });
    return () => el.removeEventListener("scroll", suit);
  }, [n, cran, page, large]);
  const va = (i: number, behavior: ScrollBehavior = "instant") => page.current?.scrollTo({ top: zone.current!.offsetTop + i * pasDe(page.current, large, cran), behavior });

  const depart = useRef(range);
  useEffect(() => {
    const { carre, ...reste } = history.state ?? {};
    if (carre) history.replaceState(reste, ""); // une seule fois : recharger la page repart du jeu
    const i = depart.current.findIndex((x) => x.slug === carre);
    if (i >= 0) page.current?.scrollTo({ top: zone.current!.offsetTop + i * pasDe(page.current, large, cran) });
    // toutes les miniatures d'avance : même en descendant vite, le carré n'est jamais vide
    depart.current.forEach((x) => { new Image().src = mini(x, large); });
  }, [page, cran, large]);

  const [tenu, setTenu] = useState(false); // le doigt est maintenu sur l'image

  // catégorie choisie : ses projets en liste sous les catégories ; un clic affiche le projet
  const liste = tag && (
    <ul aria-label={t(lang, "projets de la catégorie")} className="flex flex-wrap gap-x-4 text-sm lg:[@media(min-aspect-ratio:7/5)]:block">
      {range.map((x, i) => x.text?.themes.includes(tag) && (
        <li key={x.slug}>
          <button type="button" aria-current={i === cur || undefined} onClick={() => va(i)} className={cn("py-1 text-left transition-colors hover:text-foreground", i === cur ? "text-foreground" : "text-muted-foreground")}>{x.title}</button>
        </li>
      ))}
    </ul>
  );
  const url = (x: Project) => loc(lang, `/projets/${x.slug}`);
  // couleur des textes posés sur la photo
  const teinte = (x?: Project) => (x && (large ? gros(x)?.clair : gros(x)?.telClair)
    ? "text-foreground [--background:#000] [--foreground:#fff] [--muted-foreground:rgb(255_255_255/.8)] [--plaque:rgb(0_0_0/.6)]"
    : "text-foreground [--background:#fff] [--foreground:#000] [--muted-foreground:rgb(0_0_0/.72)] [--plaque:rgb(255_255_255/.68)]");
  // comme une plaque signalétique de machine : angles droits, cases séparées par des filets, rivets et bande hachurée
  const rivet = <span className="size-2.5 shrink-0 rounded-full border border-current [background:linear-gradient(45deg,transparent_42%,currentColor_42%,currentColor_58%,transparent_58%)]" />;
  const titre = p && <p className="text-balance text-2xl font-semibold leading-tight tracking-tight">{p.title}</p>;
  const textes = (
    <div className={cn("pointer-events-none absolute z-10 divide-y divide-foreground overflow-y-auto border border-foreground bg-[var(--plaque)] backdrop-blur-md transition-[top] duration-200", large ? "right-4 max-h-[calc(100cqh-2rem)] w-[23rem]" : "inset-x-2 max-h-[60cqh]",
      menu ? "top-[calc(var(--menu)+.5rem)]" : large ? "top-4" : "top-2", teinte(p))}>
      {p && large && (
        <>
          <p aria-hidden className={cn(ETIQUETTE, "flex items-center gap-3 px-3 py-2")}>
            {rivet}<span>n° {String(cur + 1).padStart(2, "0")}/{n}</span><span className="ml-auto">{p.text?.year}</span>{rivet}
          </p>
          <div aria-hidden className="min-h-[8.25rem] px-3 py-3">
            {titre}
            <p className="mt-2 text-sm text-muted-foreground">{p.text?.themes?.map((x) => t(lang, x)).join(" · ")}</p>
          </div>
        </>
      )}
      <p className={cn(ETIQUETTE, "whitespace-nowrap px-3 py-2 text-muted-foreground max-sm:text-[10px] max-sm:tracking-normal")}>{stage.what} · {stage.when}</p>
      {/* les catégories : un clic en met une en avant ; en avant, la catégorie choisie ou, sinon, celles du projet affiché */}
      <div role="group" aria-label={t(lang, "catégories")} className="pointer-events-auto flex divide-x divide-foreground">
        <BoutonsTags tags={tags} tag={tag} onChange={(x) => { setTag(x); va(0, rang ? "instant" : "smooth"); }} lang={lang} sansCadre actifs={tag ? undefined : p?.text?.themes} className={cn(ETIQUETTE, "flex-auto border-foreground py-2.5 aria-pressed:bg-foreground aria-pressed:text-background")} />
      </div>
      {!large && tenu ? <div aria-hidden className="px-3 py-3">{titre}</div> : tag && <div className="pointer-events-auto px-3 py-2">{liste}</div>}
      <div className="flex items-center gap-3 px-3 py-1.5">
        {rivet}<span className="h-2 flex-1 opacity-70 [background:repeating-linear-gradient(135deg,currentColor_0_2px,transparent_2px_7px)]" />{rivet}
      </div>
    </div>
  );
  // au clavier et pour les lecteurs d'écran : la liste de tous les projets ; en choisir un l'affiche
  const lecteur = (
    <ol className="sr-only">
      {range.map((x, i) => (
        <li key={x.slug}><Link href={url(x)} prefetch={false} onFocus={() => va(i)} onClick={() => note(x.slug)}>{x.title}</Link></li>
      ))}
    </ol>
  );
  // la miniature dessous, le temps que la HD arrive
  const photo = (x: Project, hd = true) => (hd ? [mini, grande] : [mini]).map((f, k) => (
    // eslint-disable-next-line @next/next/no-img-element
    <img key={k} src={f(x, large)} alt="" decoding={k ? undefined : "sync"} draggable={false} className="absolute inset-0 size-full object-cover" />
  ));
  return (
    <section ref={zone} aria-label={t(lang, "tous les projets")} className="group/carre" style={large ? { height: `calc(100cqh + ${n * cran}px)` } : undefined}>
      {!menu && <style>{"[data-menu]:not(:has(:focus-visible)){translate:0 -100%}"}</style>}
      <div className={cn("sticky top-0 z-10", large ? "h-[100cqh]" : "h-0")}>
        {textes}
        {lecteur}
        {p && large && (
          <Lien href={url(p)} slug={p.slug} onTenu={setTenu} className="size-full">
            {/* l'image affichée, et ses voisines déjà chargées mais cachées */}
            {range.map((x, i) => Math.abs(i - cur) <= 3 && (
              <span key={x.slug} className={cn("absolute inset-0 overflow-hidden", i !== cur && "invisible")}>{photo(x)}</span>
            ))}
          </Lien>
        )}
      </div>
      {!large && range.map((x, i) => (
        <Lien key={x.slug} href={url(x)} slug={x.slug} onTenu={setTenu} className="h-[100cqh] snap-start snap-always">
          {photo(x, Math.abs(i - cur) <= 2)}
        </Lien>
      ))}
    </section>
  );
}
