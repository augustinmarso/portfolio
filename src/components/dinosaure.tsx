"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { asset, type Project } from "@/lib/projects";
import { Damier } from "@/components/damier";
import { HAUTEUR, LARGEUR, Trex, type Cactus, type Etat } from "@/lib/trex";
import { loc, t, type Lang } from "@/lib/i18n";
import { useLang } from "@/lib/use-lang";
import { cn } from "@/lib/utils";
// taille de chaque projet détouré, en unités du jeu (images : public/projects/<slug>/dino.webp) ; un projet absent d'ici ne joue pas
import tailles from "@/data/dino.json";

// La nuit, les couleurs de la vue s'inversent (celles du jour sont celles du site, noir sur blanc).
const NUIT = "--background:#000;--foreground:#dfdedb;--muted-foreground:#a09c97;--border:#3c4043";

// typo du jeu (celle du score), pour le jeu et ses textes ; l'en-tête et le carré gardent la Scoutie du site
const POLICE = '"Press Start 2P",monospace';
const ENTREE = 700; // ms entre le choc et l'entrée dans le projet : à peine le temps de lire son nom

// Vue d'accueil « dinosaure » : en haut, le jeu et la mise en page de Chrome sans connexion, où chaque cactus est un projet
// détouré ; foncer dedans donne son nom. En dessous, tous les projets en damier (damier.tsx).
export function Dinosaure({ projects }: { projects: Project[] }) {
  const lang = useLang();
  const page = useRef<HTMLDivElement>(null);
  const [nuit, setNuit] = useState(false);
  return (
    <>
      {nuit && <style>{`html:root:root{${NUIT}}`}</style>}
      <div ref={page} tabIndex={-1} className="fixed inset-0 overflow-y-auto overflow-x-hidden overscroll-contain bg-background text-foreground outline-none transition-colors duration-1000 [container-type:size] [--menu:3rem] sm:[--menu:52px]">
        <Jeu projects={projects} lang={lang} page={page} onNuit={setNuit} />
        <Damier projects={projects} lang={lang} page={page} />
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
      className={cn("flex min-h-[max(28rem,calc(100%-6rem))] cursor-pointer flex-col items-center overflow-hidden px-4 pt-[calc(var(--menu)+1.75rem)] sm:px-20 sm:pt-[calc(var(--menu)+2.25rem)]", etat === "jeu" && "touch-none select-none")}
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
