"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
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

const hd = (p: Project) => {
  const f = (rondsHd as Record<string, string>)[p.slug];
  return f ? asset(`/projects/${p.slug}/${f}`) : p.cover.src;
};

// Couleurs de cette vue : le gris et blanc de la page hors ligne de Chrome (au lieu du bleu sur beige du site), inversées la nuit.
const JOUR = "--background:#fff;--foreground:#202124;--muted-foreground:#5f6368;--border:#dadce0";
const NUIT = "--background:#000;--foreground:#dfdedb;--muted-foreground:#a09c97;--border:#3c4043";

// typo du jeu (celle du score), pour le jeu et ses textes ; l'en-tête et la grille gardent la Scoutie du site
const POLICE = '"Press Start 2P",monospace';
const ENTREE = 2000; // ms entre le choc et l'entrée dans le projet : le temps de lire son nom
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
      <style>{`html.ostensoir{${nuit ? NUIT : JOUR}}[data-decor]{display:none!important}`}</style>
      <div ref={page} tabIndex={-1} className="fixed inset-x-0 bottom-0 top-12 overflow-y-auto overscroll-contain bg-background text-foreground outline-none transition-colors duration-1000 sm:top-[52px]">
        <Jeu projects={projects} lang={lang} page={page} onNuit={setNuit} onProjet={percute} trouve={trouve} />
        {trouve && <Fil projects={projects} people={people} lang={lang} percute={projects.find((x) => x.slug === dernier)} />}
      </div>
    </>
  );
}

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

  useEffect(() => {
    const g = new Trex(toile.current!, asset(""), depart.current, { etat: (e, x) => { setEtat(e); setTouche(x); if (x) onProjet(x); }, nuit: onNuit });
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
      className={cn("flex min-h-[380px] flex-col items-center overflow-hidden pl-10 pr-4 pt-8 sm:px-20 sm:pt-9", etat === "jeu" && "touch-none select-none")}
      style={{ minHeight: trouve ? 460 : "100%", fontFamily: POLICE, fontSynthesis: "none" }} // la grille monte sous le jeu une fois trouvée
    >
      <canvas
        ref={toile}
        role="img"
        aria-label={t(lang, "Dinosaure en pixels qui court et saute par-dessus les projets")}
        onClick={() => { if (etat !== "jeu") jeu.current?.saute(); }}
        className="shrink-0 cursor-pointer"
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
        <div aria-hidden={lance} className={cn("w-full pt-3 text-[15px] leading-relaxed text-muted-foreground transition-opacity duration-300", lance && "opacity-0")} style={{ maxWidth: largeur }}>
          <h2 className="mb-3 text-xl text-foreground sm:text-2xl">{t(lang, "Pas de connexion ? Tant mieux.")}</h2>
          <p className="mb-5 text-pretty">
            {t(lang, "Décrocher, je trouve ça important, et mes projets vont dans le même sens : ils te rendent à la vraie vie. (Oui, je te l'annonce sur un écran.)")}
          </p>
          <h3 className="mb-3 text-foreground">
            <span className="[@media(hover:none)]:hidden">{t(lang, "Appuie sur espace pour jouer")}</span>
            <span className="hidden [@media(hover:none)]:inline">{t(lang, "Touche le dinosaure pour jouer")}</span>
          </h3>
          <p>{t(lang, "Essaie de :")}</p>
          <ul className="my-1 list-disc pl-10">
            <li>{t(lang, "sauter par-dessus les projets")}</li>
            <li>{t(lang, "foncer dans un projet pour découvrir son nom")}</li>
            <li>{t(lang, "en percuter un premier pour faire apparaître tous les autres")}</li>
          </ul>
          <p className="mt-3 text-xs">ERR_INTERNET_DISCONNECTED</p>
        </div>
      )}
    </section>
  );
}

// Tous les projets en grille par 3, comme un profil Instagram. Chaque image a ses deux versions (objet seul / avec les gens) :
// le survol montre l'autre, l'interrupteur du bas les change toutes, et au doigt elles alternent.
// Au survol, le titre apparaît à gauche de la grille, l'année et les thèmes à droite ; sans la place ou au doigt, le titre est sous l'image.
function Fil({ projects, people, lang, percute }: { percute?: Project; projects: Project[]; people: boolean; lang: Lang }) {
  const [vu, setVu] = useState<string | null>(null);
  const p = projects.find((x) => x.slug === vu);
  const actifs = (p ?? percute)?.text?.themes;
  const tags = useMemo(() => tagsDe(projects), [projects]);
  const [tag, setTag] = useState<string | null>(null);
  const image = "absolute inset-0 size-full object-cover transition-opacity duration-300 ease-out";
  const cote = "sticky top-[calc(50dvh-6rem)] hidden animate-in fade-in duration-300 lg:[@media(hover:hover)]:block";
  return (
    <div className="grid grid-cols-1 items-start gap-x-8 pb-24 pl-10 pr-2 duration-700 animate-in fade-in slide-in-from-bottom-8 motion-reduce:animate-none sm:px-20 lg:px-8 lg:[@media(hover:hover)]:grid-cols-[minmax(0,1fr)_minmax(0,620px)_minmax(0,1fr)]">
      <div aria-hidden className="contents">
        <p key={vu} className={cn(cote, "text-balance text-right text-2xl font-semibold leading-tight tracking-tight xl:text-3xl")}>{p?.title}</p>
      </div>
      <div className="mx-auto w-full max-w-[620px]">
        {/* les catégories du plateau, étalées sur la largeur des images : un clic en met une en avant ; en noir, la catégorie choisie ou, sinon, celles du projet survolé ou percuté */}
        <div role="group" aria-label={t(lang, "catégories")} className="mb-3 flex justify-between">
          <BoutonsTags tags={tags} tag={tag} onChange={setTag} lang={lang} sansCadre actifs={tag ? undefined : actifs} className="py-1" />
        </div>
      <ol aria-label={t(lang, "tous les projets")} onPointerLeave={() => setVu(null)} className="grid grid-cols-3 gap-1">
        {projects.map((p, i) => (
          <li key={p.slug} className={cn("transition-opacity duration-300", tag && !p.text?.themes.includes(tag) && "opacity-15 focus-within:opacity-100 hover:opacity-100")}>
            <Link
              href={loc(lang, `/projets/${p.slug}`)}
              prefetch={false}
              onPointerEnter={(e) => { if (e.pointerType === "mouse") setVu(p.slug); }}
              onFocus={() => setVu(p.slug)}
              onBlur={() => setVu(null)}
              className="group block outline-none"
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
                    className={cn(image, people ? "opacity-100 [@media(hover:hover)]:group-hover:opacity-0" : "people-blink opacity-0 [@media(hover:hover)]:group-hover:opacity-100")}
                  />
                )}
              </span>
              <span className="block pb-3 pt-1.5 text-xs font-semibold leading-tight sm:text-sm lg:[@media(hover:hover)]:sr-only">{p.title}</span>
            </Link>
          </li>
        ))}
      </ol>
      </div>
      <div aria-hidden className="contents">
        <p key={vu} className={cn(cote, "text-sm text-muted-foreground")}>
          {p?.text?.year && <span className="block text-lg font-semibold text-foreground">{p.text.year}</span>}
          {p?.text?.themes?.map((x) => t(lang, x)).join(" · ")}
        </p>
      </div>
    </div>
  );
}
