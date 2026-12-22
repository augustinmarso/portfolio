"use client";

import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { pageCv } from "@/lib/pages";
import { asset, type Project } from "@/lib/projects";
import { BoutonsTags, tagsDe } from "@/components/boutons-tags";
import { HAUTEUR, LARGEUR, Trex, type Cactus, type Etat, type Perso } from "@/lib/trex";
import { loc, t, type Lang } from "@/lib/i18n";
import { useLang } from "@/lib/use-lang";
import { cn } from "@/lib/utils";
// taille de chaque projet détouré, en unités du jeu (images : public/projects/<slug>/dino.webp) ; un projet absent d'ici ne joue pas
import tailles from "@/data/dino.json";
// versions HD des couvertures, même image que la miniature
import rondsHd from "@/data/ronds-hd.json";

const hd = (p: Project) => {
  const f = (rondsHd as Record<string, string>)[p.slug];
  return f ? asset(`/projects/${p.slug}/${f}`) : p.cover.src;
};

// La nuit, les couleurs de la vue s'inversent (celles du jour sont celles du site, noir sur blanc).
const NUIT = "--background:#000;--foreground:#dfdedb;--muted-foreground:#a09c97;--border:#3c4043";

// typo du jeu (celle du score), pour le jeu et ses textes ; l'en-tête et la grille gardent la Scoutie du site
const POLICE = '"Press Start 2P",monospace';
const ENTREE = 700; // ms entre le choc et l'entrée dans le projet : à peine le temps de lire son nom
const TROUVE = "dino-trouve";

// Vue d'accueil « dinosaure » : en haut, le jeu et la mise en page de Chrome sans connexion, où chaque cactus est un projet
// détouré ; foncer dedans donne son nom. Le premier projet percuté fait apparaître en dessous
// tous les projets en grille par 3, à la façon d'Instagram.
export function Dinosaure({ projects, people }: { projects: Project[]; people: boolean }) {
  const lang = useLang();
  const page = useRef<HTMLDivElement>(null);
  const [nuit, setNuit] = useState(false);
  // le fil n'apparaît qu'une fois le premier projet percuté, puis reste là (aussi au retour d'une page projet, dans le même onglet)
  const [trouve, setTrouve] = useState(() => { try { return sessionStorage.getItem(TROUVE) === "1"; } catch { return false; } });
  const [dernier, setDernier] = useState<string | null>(null); // dernier projet percuté
  const percute = useCallback((slug: string) => {
    setDernier(slug);
    setTrouve(true);
    try { sessionStorage.setItem(TROUVE, "1"); } catch {}
  }, []);
  return (
    <>
      {nuit && <style>{`html:root:root{${NUIT}}`}</style>}
      <div ref={page} tabIndex={-1} className="fixed inset-x-0 bottom-0 top-12 overflow-y-auto overscroll-contain bg-background text-foreground outline-none transition-colors duration-1000 sm:top-[52px]">
        <Jeu projects={projects} lang={lang} page={page} onNuit={setNuit} onProjet={percute} trouve={trouve} />
        {trouve && <Fil projects={projects} people={people} lang={lang} percute={projects.find((x) => x.slug === dernier)} />}
      </div>
    </>
  );
}

// on commence avec le dinosaure ; le pélican reste en revenant d'un projet, et recharger la page remet le dinosaure
let dernierPerso: Perso = "dinosaure";

function Jeu({ projects, lang, page, onNuit, onProjet, trouve }: { trouve: boolean; projects: Project[]; lang: Lang; page: React.RefObject<HTMLDivElement | null>; onNuit: (n: boolean) => void; onProjet: (slug: string) => void }) {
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
  // la petite phrase sous le jeu fait venir le pélican (pas sur téléphone)
  const [perso, setPerso] = useState<Perso>(dernierPerso);
  const persoDepart = useRef(perso);
  const change = () => {
    const x: Perso = perso === "pelican" ? "dinosaure" : "pelican";
    setPerso(x);
    jeu.current?.incarne(x);
    page.current?.focus({ preventScroll: true }); // la barre d'espace relance le jeu, pas la phrase
    dernierPerso = x;
  };
  const pelican = perso === "pelican";

  useEffect(() => {
    const g = new Trex(toile.current!, asset(""), depart.current, { etat: (e, x) => { setEtat(e); setTouche(x); if (x) onProjet(x); }, nuit: onNuit }, persoDepart.current);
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
  }, [onNuit, onProjet, page]);

  useEffect(() => { jeu.current?.charge(cactus); }, [cactus]);

  // Perdu sur un projet : on y entre tout seul peu après. Rejouer, cliquer, défiler vers la grille ou naviguer au clavier (Tab) l'annule.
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
      // un clic n'importe où autour du jeu le lance (ou relance), sauf sur un lien ou un bouton ; la grille des projets est en dehors
      onClick={(e) => { if (etat !== "jeu" && !(e.target as Element).closest("a,button") && window.getSelection()?.isCollapsed !== false) jeu.current?.saute(); }}
      className={cn("flex min-h-[380px] cursor-pointer flex-col items-center overflow-hidden px-4 pt-7 sm:px-20 sm:pt-9", etat === "jeu" && "touch-none select-none")}
      style={{ minHeight: trouve ? "max(470px, calc(100% - 150px))" : "100%", fontFamily: POLICE, fontSynthesis: "none" }} // une fois la grille trouvée : la mention du stage, les catégories et le haut des premières images dépassent en bas de l'écran
    >
      <canvas
        ref={toile}
        role="img"
        aria-label={t(lang, pelican ? "Pélican en pixels qui court et saute par-dessus les projets" : "Dinosaure en pixels qui court et saute par-dessus les projets")}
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
          <p className="mb-2 text-balance text-foreground">{t(lang, "Quand il n'y a plus de connexion, ça laisse de la place pour le jeu.")}</p>
          <p className="mb-4 text-pretty sm:mb-6">{t(lang, "Décrocher, je trouve ça important, et mes projets vont dans le même sens.")}</p>
          <h3 className="whitespace-nowrap text-foreground max-sm:text-[2.75vw]">
            <span className="[@media(hover:none)]:hidden">{t(lang, "Appuie sur espace pour jouer et découvrir mes projets")}</span>
            <span className="hidden [@media(hover:none)]:inline">{t(lang, "Tape sur le dinosaure pour jouer et découvrir mes projets")}</span>
          </h3>
          <p className="mt-1 hidden text-[10px] sm:[@media(hover:hover)]:block">
            {pelican && <>{t(lang, "Ce n'est pas un dinosaure, c'est un pélican.")} </>}
            <button type="button" disabled={lance} onClick={change} className="cursor-pointer py-2.5 text-left underline underline-offset-4 hover:text-foreground">
              {t(lang, pelican ? "Revoir le dinosaure" : "C'est bien, le dinosaure. Mais si on veut, on a le pélican, qui est mon animal préféré.")}
            </button>
          </p>
        </div>
      )}
    </section>
  );
}

// Tous les projets en grille par 3 (par 2 sur téléphone), comme un profil Instagram. Chaque image a ses deux versions (objet seul / avec les gens) :
// le survol montre l'autre, l'interrupteur du bas les change toutes, et au doigt elles alternent.
// Au survol, le titre apparaît à gauche de la grille, l'année et les thèmes à droite, sur la ligne de l'image, et ils restent jusqu'au projet suivant ; sans la place, il s'écrit sur l'image au survol ou, au doigt,
// tant qu'on le garde posé dessus, avec la version « avec les gens » (relâcher n'ouvre alors pas le projet ; un toucher simple l'ouvre).
function Fil({ projects, people, lang, percute }: { percute?: Project; projects: Project[]; people: boolean; lang: Lang }) {
  const [vu, setVu] = useState<string | null>(null);
  const p = projects.find((x) => x.slug === vu);
  const stage = pageCv(lang).sections[0].items[0]; // « stage recherché » : première ligne de cv.json
  const actifs = (p ?? percute)?.text?.themes;
  const tags = useMemo(() => tagsDe(projects), [projects]);
  const [tag, setTag] = useState<string | null>(null);
  // catégorie choisie : ses projets remontent en tête, les autres suivent, estompés
  // les plus récents d'abord ; dans une même année, le dernier ajouté passe devant
  const range = useMemo(() => {
    const dedans = (x: Project) => !tag || !!x.text?.themes.includes(tag);
    const recents = [...projects].reverse().sort((a, b) => Number(b.text?.year ?? 0) - Number(a.text?.year ?? 0));
    return [...recents.filter(dedans), ...recents.filter((x) => !dedans(x))];
  }, [projects, tag]);
  const [tenu, setTenu] = useState<string | null>(null); // image sous le doigt maintenu
  const appui = useRef({ minuteur: 0, doigt: false, long: false });
  const lache = () => { clearTimeout(appui.current.minuteur); setTenu(null); };
  useEffect(() => { const a = appui.current; return () => clearTimeout(a.minuteur); }, []);
  // les images glissent de leur ancienne place à la nouvelle
  const liste = useRef<HTMLOListElement>(null);
  const places = useRef(new Map<string, [number, number]>());
  useLayoutEffect(() => {
    const calme = matchMedia("(prefers-reduced-motion: reduce)").matches;
    const avant = places.current, apres = new Map<string, [number, number]>();
    for (const li of liste.current!.children as Iterable<HTMLElement>) {
      const slug = li.dataset.slug!, x = li.offsetLeft, y = li.offsetTop, a = avant.get(slug);
      apres.set(slug, [x, y]);
      if (a && !calme && (a[0] !== x || a[1] !== y)) li.animate([{ transform: `translate(${a[0] - x}px,${a[1] - y}px)` }, { transform: "none" }], { duration: 500, easing: "cubic-bezier(.23,1,.32,1)" });
    }
    places.current = apres;
  }, [range]);
  // les textes de côté se calent sur la ligne de l'image, quelle que soit sa place (seulement sur grand écran : 3 par ligne, 4 px entre les lignes)
  const lignes = Math.ceil(range.length / 3), ligne = Math.floor(Math.max(0, range.findIndex((x) => x.slug === vu)) / 3);
  const calage = { top: `calc((100% + 4px) / ${lignes} * ${ligne})`, height: `calc((100% + 4px) / ${lignes} - 4px)`, width: "calc((100vw - 620px) / 2 - 4rem)" };
  const image = "absolute inset-0 size-full object-cover transition-opacity duration-300 ease-out";
  const cote = "absolute hidden flex-col justify-center transition-[top] duration-500 ease-[cubic-bezier(.23,1,.32,1)] lg:[@media(hover:hover)]:flex";
  return (
    <div className="px-4 pb-24 duration-700 animate-in fade-in slide-in-from-bottom-8 motion-reduce:animate-none sm:px-20">
      <div className="mx-auto w-full max-w-[620px]">
        <p className="mb-2 text-sm lowercase text-muted-foreground">{stage.what} · {stage.when}</p>
        {/* les catégories du plateau, étalées sur la largeur des images : un clic en met une en avant ; en noir, la catégorie choisie ou, sinon, celles du projet survolé ou percuté */}
        <div role="group" aria-label={t(lang, "catégories")} className="mb-3 flex justify-between">
          <BoutonsTags tags={tags} tag={tag} onChange={setTag} lang={lang} sansCadre actifs={tag ? undefined : actifs} className="py-1" />
        </div>
        <div className="relative">
          {p && (
            <>
              <p aria-hidden style={calage} className={cn(cote, "right-full mr-8 text-balance text-right text-xl font-semibold leading-tight tracking-tight xl:text-3xl")}>{p.title}</p>
              <p aria-hidden style={calage} className={cn(cote, "left-full ml-8 text-sm text-muted-foreground")}>
                {p.text?.year && <span className="block text-lg font-semibold text-foreground">{p.text.year}</span>}
                <span>{p.text?.themes?.map((x) => t(lang, x)).join(" · ")}</span>
              </p>
            </>
          )}
      <ol ref={liste} aria-label={t(lang, "tous les projets")} className="grid grid-cols-2 gap-1 sm:grid-cols-3">
        {range.map((p, i) => (
          <li key={p.slug} data-slug={p.slug} className={cn("transition-opacity duration-300", tag && !p.text?.themes.includes(tag) && "opacity-15 focus-within:opacity-100 hover:opacity-100")}>
            <Link
              href={loc(lang, `/projets/${p.slug}`)}
              prefetch={false}
              onPointerEnter={(e) => { if (e.pointerType === "mouse") setVu(p.slug); }}
              onFocus={() => setVu(p.slug)}
              draggable={false}
              onPointerDown={(e) => {
                const a = appui.current;
                clearTimeout(a.minuteur);
                a.long = false; a.doigt = e.pointerType === "touch";
                if (a.doigt) a.minuteur = window.setTimeout(() => { a.long = true; setTenu(p.slug); }, 250);
              }}
              onPointerUp={lache}
              onPointerCancel={lache} // le doigt fait défiler la page
              onContextMenu={(e) => { if (appui.current.doigt) e.preventDefault(); }} // pas de menu du lien par-dessus le nom
              onClick={(e) => { if (appui.current.long) { e.preventDefault(); appui.current.long = false; } }}
              className="group block select-none outline-none [-webkit-touch-callout:none]"
            >
              <span className="relative block aspect-square overflow-hidden bg-foreground/5 group-focus-visible:ring-2 group-focus-visible:ring-foreground">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={hd(p)} alt="" loading="lazy" decoding="async" draggable={false} className={image} />
                {p.hover && (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={p.hover.src}
                    alt=""
                    loading="lazy"
                    decoding="async"
                    draggable={false}
                    style={{ animationDuration: `${7 + (i % 4)}s`, animationDelay: `${-(i * 1.7) % 7}s` }}
                    className={cn(image, tenu === p.slug ? "opacity-100" : people ? "opacity-100 [@media(hover:hover)]:group-hover:opacity-0" : "people-blink opacity-0 [@media(hover:hover)]:group-hover:opacity-100")}
                  />
                )}
                {/* en haut de l'image, pour que le doigt ne le cache pas */}
                <span className={cn("absolute inset-x-0 top-0 bg-background/90 px-2.5 py-2 text-sm font-semibold leading-tight opacity-0 transition-opacity duration-200 lg:hidden [@media(hover:hover)]:group-hover:opacity-100", tenu === p.slug && "opacity-100")}>{p.title}</span>
              </span>
              <span className="sr-only hidden lg:block">{p.title}</span>
            </Link>
          </li>
        ))}
      </ol>
        </div>
      </div>
    </div>
  );
}
