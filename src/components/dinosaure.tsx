"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { asset, type Project } from "@/lib/projects";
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

// Vue d'accueil « dinosaure » : en haut, le jeu et la mise en page de Chrome sans connexion, où chaque cactus est un projet
// détouré ; foncer dedans donne son nom. En dessous, tous les projets en fil, à la façon d'Instagram.
export function Dinosaure({ projects, people }: { projects: Project[]; people: boolean }) {
  const lang = useLang();
  const page = useRef<HTMLDivElement>(null);
  const [nuit, setNuit] = useState(false);
  return (
    <>
      <style>{`html.ostensoir{${nuit ? NUIT : JOUR}}[data-decor]{display:none!important}`}</style>
      <div ref={page} tabIndex={-1} className="fixed inset-x-0 bottom-0 top-12 overflow-y-auto overscroll-contain bg-background text-foreground outline-none transition-colors duration-1000 sm:top-[52px]">
        <Jeu projects={projects} lang={lang} page={page} onNuit={setNuit} />
        <Fil projects={projects} people={people} lang={lang} page={page} />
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
  const [dim, setDim] = useState({ l: LARGEUR, s: 1 });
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

    // comme dans Chrome : 600 de large au plus au repos, puis agrandi à la fenêtre une fois la partie lancée
    const mesure = () => {
      const el = zone.current;
      if (!el) return;
      const st = getComputedStyle(el), large = el.clientWidth - parseFloat(st.paddingLeft) - parseFloat(st.paddingRight);
      const l = Math.min(LARGEUR, Math.floor(large));
      const s = Math.max(1, Math.min(large / l, (el.clientHeight - 230) / HAUTEUR));
      g.taille(l, s * (window.devicePixelRatio || 1));
      setDim({ l, s });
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

  const lance = etat !== "attente";
  const s = lance ? dim.s : 1;
  const p = projects.find((x) => x.slug === touche);
  return (
    <section
      ref={zone}
      aria-label={t(lang, "Jeu du dinosaure : chaque cactus est un projet")}
      // au doigt : pendant la partie, toucher n'importe où fait sauter ; sinon la page défile normalement
      onPointerDown={(e) => { if (etat === "jeu" && e.button === 0) jeu.current?.saute(); }}
      onPointerUp={() => jeu.current?.lache()}
      className={cn("flex min-h-[380px] flex-col items-center overflow-hidden pl-10 pr-4 pt-6 sm:px-20 sm:pt-9", etat === "jeu" && "touch-none select-none")}
      style={{ height: "calc(100% - 84px)", fontFamily: 'system-ui,"Segoe UI",Roboto,Tahoma,sans-serif' }}
    >
      <canvas
        ref={toile}
        role="img"
        aria-label={t(lang, "Dinosaure en pixels qui court et saute par-dessus les projets")}
        onClick={() => { if (etat !== "jeu") jeu.current?.saute(); }}
        className="shrink-0 cursor-pointer"
        style={{ width: dim.l * s, height: HAUTEUR * s, transition: lance ? "width 250ms cubic-bezier(.4,0,1,1) 400ms, height 250ms cubic-bezier(.4,0,1,1) 400ms" : undefined }}
      />
      {etat === "perdu" ? (
        // la place du titre de la page : le nom du projet percuté
        <div role="status" className="w-full pt-5" style={{ maxWidth: dim.l }}>
          <h2 className="text-balance text-[clamp(1.5rem,5vw,2.25rem)] font-medium leading-tight">{p ? p.title : t(lang, "Un ptérodactyle !")}</h2>
          {p && <p className="mt-1 text-[15px] text-muted-foreground">{[p.text?.year, p.text?.themes?.map((x) => t(lang, x)).join(" · ")].filter(Boolean).join(" · ")}</p>}
          <div className="mt-4 flex flex-wrap gap-2 text-sm font-medium">
            {p && (
              <Link href={loc(lang, `/projets/${p.slug}`)} className="inline-flex items-center rounded-full bg-foreground px-5 py-2.5 text-background hover:opacity-85">
                {t(lang, "voir le projet")}
              </Link>
            )}
            <button type="button" onClick={() => jeu.current?.rejoue()} className="inline-flex items-center rounded-full border border-border px-5 py-2.5 hover:bg-foreground/5">
              {t(lang, "rejouer")}
            </button>
          </div>
        </div>
      ) : (
        <div aria-hidden={lance} className={cn("w-full pt-3 text-[15px] leading-relaxed text-muted-foreground transition-opacity duration-300", lance && "opacity-0")} style={{ maxWidth: dim.l }}>
          <h2 className="mb-3 text-2xl font-medium text-foreground">
            <span className="[@media(hover:none)]:hidden">{t(lang, "Appuie sur espace pour jouer")}</span>
            <span className="hidden [@media(hover:none)]:inline">{t(lang, "Touche le dinosaure pour jouer")}</span>
          </h2>
          <p>{t(lang, "Essaie de :")}</p>
          <ul className="my-1 list-disc pl-10">
            <li>{t(lang, "sauter par-dessus les projets")}</li>
            <li>{t(lang, "foncer dans un projet pour découvrir son nom")}</li>
            <li>{t(lang, "descendre pour les voir tous")}</li>
          </ul>
          <p className="mt-3 text-xs">ERR_PROJECTS_NOT_DISCOVERED</p>
        </div>
      )}
    </section>
  );
}

// Tous les projets l'un sous l'autre, colonne centrée de la largeur d'une publication Instagram. Chaque image a ses deux versions
// (objet seul / avec les gens) : le survol montre l'autre, l'interrupteur du bas les change toutes, et au doigt elles alternent.
// Le titre, à gauche, et l'année avec les thèmes, à droite, apparaissent quand le projet arrive au milieu de l'écran.
function Fil({ projects, people, lang, page }: { projects: Project[]; people: boolean; lang: Lang; page: React.RefObject<HTMLDivElement | null> }) {
  const liste = useRef<HTMLOListElement>(null);
  const [vu, setVu] = useState<string | null>(null);
  useEffect(() => {
    const io = new IntersectionObserver(
      (es) => es.forEach((e) => {
        const slug = (e.target as HTMLElement).dataset.slug!;
        setVu((v) => (e.isIntersecting ? slug : v === slug ? null : v));
      }),
      { root: page.current, rootMargin: "-50% 0px -50% 0px" } // la ligne du milieu de l'écran
    );
    [...liste.current!.children].forEach((c) => io.observe(c));
    return () => io.disconnect();
  }, [projects, page]);

  return (
    <ol ref={liste} aria-label={t(lang, "tous les projets")} className="pb-[30vh] pl-10 pr-2 sm:px-20">
      {projects.map((p, i) => {
        const { width, height } = p.cover;
        const texte = cn("transition-[opacity,translate] duration-500 ease-out group-focus-within:translate-x-0 group-focus-within:opacity-100", vu === p.slug ? "translate-x-0 opacity-100" : "opacity-0");
        const image = "absolute inset-0 size-full object-cover transition-opacity duration-300 ease-out";
        return (
          <li key={p.slug} data-slug={p.slug} className="py-3 sm:py-5">
            <Link
              href={loc(lang, `/projets/${p.slug}`)}
              prefetch={false}
              className="group mx-auto grid max-w-6xl grid-cols-[minmax(0,1fr)_2rem] items-center gap-x-2 outline-none md:grid-cols-[minmax(0,1fr)_minmax(0,470px)_minmax(0,1fr)] md:gap-x-8"
            >
              <span className={cn("hidden text-balance text-right text-2xl font-semibold leading-tight tracking-tight md:block lg:text-3xl", texte, vu !== p.slug && "translate-x-4")}>{p.title}</span>
              {/* cadre d'une publication : jamais plus haut que 4:5 ni plus large que 3:2 */}
              <span className="relative block w-full overflow-hidden rounded-[4px] bg-foreground/5 group-focus-visible:ring-2 group-focus-visible:ring-foreground" style={{ aspectRatio: Math.min(1.5, Math.max(0.8, width / height)) }}>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={hd(p)} alt={p.title} loading={i ? "lazy" : "eager"} decoding="async" draggable={false} className={image} />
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
              {/* téléphone : le titre se lit de bas en haut, sur le côté */}
              <span aria-hidden className={cn("max-h-full rotate-180 justify-self-center overflow-hidden text-base font-semibold leading-tight [writing-mode:vertical-rl] md:hidden", texte)}>{p.title}</span>
              <span className={cn("hidden text-sm text-muted-foreground md:block", texte, vu !== p.slug && "-translate-x-4")}>
                {p.text?.year && <span className="block text-lg font-semibold text-foreground">{p.text.year}</span>}
                {p.text?.themes?.map((x) => t(lang, x)).join(" · ")}
              </span>
            </Link>
          </li>
        );
      })}
    </ol>
  );
}
