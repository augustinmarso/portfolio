"use client";

import { loc, t } from "@/lib/i18n";
import { useLang } from "@/lib/use-lang";
import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { asset, type Project } from "@/lib/projects";
import { cn } from "@/lib/utils";
// même recadrage carré que le cercle et le plateau (scripts/cadrage-carre.py)
import cadrage from "@/data/cadrage.json";
// versions HD des couvertures, même image et même cadre que la miniature, retrouvées dans
// l'historique du dépôt, les planches du projet ou les sources (behance/_covers, rendus) : nettes en très gros rond
import rondsHd from "@/data/ronds-hd.json";

const cadreDe = (p: Project) => ({ objectPosition: (cadrage as Record<string, string>)[p.slug] });
const DOUX = "ease-[cubic-bezier(0.22,1,0.36,1)]";
// pas d'image de survol (avec les mains) en grand : demande d'Augustin
const hd = (p: Project) => {
  const f = (rondsHd as Record<string, string>)[p.slug];
  return f ? asset(`/projects/${p.slug}/${f}`) : p.cover.src;
};

// Tous les projets en grand, ouverts par le rond « tout voir » du plateau : en haut, de très gros ronds qui défilent
// de côté (celui du milieu en entier, ses voisins plus petits de chaque côté) ; en bas, un petit rond par projet,
// celui où l'on est mis en avant, pour savoir où on en est. On défile au doigt, à la molette, aux flèches,
// ou en touchant un petit rond ; le gros rond du milieu (ou Entrée) ouvre le projet ; Échap ou × ferme.
export function TousLesProjets({ projects: liste, onClose }: { projects: Project[]; onClose: () => void }) {
  // ordre tiré au hasard à chaque ouverture (la vue n'existe que dans le navigateur, après un clic : pas d'écart avec le serveur)
  const [projects] = useState(() => {
    const m = [...liste];
    for (let i = m.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [m[i], m[j]] = [m[j], m[i]]; }
    return m;
  });
  const router = useRouter();
  const piste = useRef<HTMLDivElement>(null); // les gros ronds
  const petits = useRef<HTMLDivElement>(null); // les petits ronds
  const fermer = useRef<HTMLButtonElement>(null);
  const [cur, setCur] = useState(0);
  const curRef = useRef(0);
  // rond visé par la dernière flèche (ou molette) tant que le défilement n'y est pas arrivé : plusieurs appuis rapides s'additionnent
  const vise = useRef<number | null>(null);
  const suivant = (pas: number) => va((vise.current ?? curRef.current) + pas);
  // glissé à la souris (le doigt et le pavé tactile défilent déjà seuls) : la piste suit le pointeur, puis, lâchée,
  // file vers le rond le plus proche de là où l'élan l'aurait menée ; pendant ce temps l'aimant est coupé
  const tire = useRef<{ x: number; gauche: number; dernierX: number; t: number; v: number; bouge: boolean; depart: number } | null>(null);
  const aTire = useRef(false); // un glissé vient de finir : le clic qui suit n'ouvre rien
  const [libre, setLibre] = useState(false);
  const n = projects.length;
  const lang = useLang();

  const doux = () => (window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth") as ScrollBehavior;
  // centre le gros rond i dans la piste
  const va = (i: number, behavior: ScrollBehavior = doux()) => {
    const k = Math.max(0, Math.min(n - 1, i));
    const el = piste.current, c = el?.children[k] as HTMLElement | undefined;
    vise.current = k;
    if (el && c) el.scrollTo({ left: c.offsetLeft + c.offsetWidth / 2 - el.clientWidth / 2, behavior });
  };
  // remplace l'entrée « tous les projets » de l'historique : le retour depuis le projet ramène au plateau
  const ouvre = (i: number) => router.replace(loc(lang, `/projets/${projects[i].slug}`));

  // à chaque image du défilement : chaque gros rond rétrécit et pâlit selon sa distance au milieu (sans passer par React,
  // pour rester fluide) ; le projet le plus proche du milieu devient le projet courant
  useEffect(() => {
    const el = piste.current;
    if (!el) return;
    let image = 0;
    const maj = () => {
      image = 0;
      const milieu = el.scrollLeft + el.clientWidth / 2;
      let proche = 0, mieux = Infinity;
      [...el.children].forEach((c, i) => {
        const b = c as HTMLElement, w = b.offsetWidth || 1;
        const d = (b.offsetLeft + w / 2 - milieu) / w; // en largeurs de rond
        const a = Math.min(Math.abs(d), 2);
        const rond = b.firstElementChild as HTMLElement;
        rond.style.scale = String(1 - a * 0.3);
        rond.style.opacity = String(1 - a * 0.38);
        if (Math.abs(d) < mieux) { mieux = Math.abs(d); proche = i; }
      });
      if (proche !== curRef.current) { curRef.current = proche; setCur(proche); }
      if (vise.current === proche) vise.current = null; // arrivé : plus de cible en attente
      // l'aimant (coupé pendant un glissé à la souris) ne revient qu'une fois un rond pile au milieu :
      // remis en route plus tôt, Chrome recolle le rond d'où l'on est parti
      if (mieux < 0.01 && !tire.current) setLibre(false);
    };
    const surDefile = () => { if (!image) image = requestAnimationFrame(maj); };
    maj();
    el.addEventListener("scroll", surDefile, { passive: true });
    // fenêtre redimensionnée : le rond courant revient au milieu ; seulement si la largeur change (la hauteur bouge
    // avec la longueur du titre, et recentrer à ce moment-là couperait le défilement en cours)
    let largeur = el.clientWidth;
    const ro = new ResizeObserver(() => {
      if (el.clientWidth !== largeur) { largeur = el.clientWidth; va(curRef.current, "auto"); }
      maj();
    });
    ro.observe(el);
    return () => { el.removeEventListener("scroll", surDefile); ro.disconnect(); cancelAnimationFrame(image); };
  }, [n]); // eslint-disable-line react-hooks/exhaustive-deps

  // la molette (haut / bas) fait passer d'un projet à l'autre, un cran à la fois ; le glissé de côté du pavé tactile reste natif
  useEffect(() => {
    const el = piste.current;
    if (!el) return;
    let attente = 0, cumul = 0;
    const roule = (e: WheelEvent) => {
      if (Math.abs(e.deltaY) <= Math.abs(e.deltaX)) return;
      e.preventDefault();
      cumul += e.deltaY;
      if (Date.now() < attente || Math.abs(cumul) < 30) return;
      suivant(Math.sign(cumul));
      cumul = 0;
      attente = Date.now() + 420; // l'élan du pavé tactile ne saute pas plusieurs projets d'un coup
    };
    el.addEventListener("wheel", roule, { passive: false });
    return () => el.removeEventListener("wheel", roule);
  }, [n]); // eslint-disable-line react-hooks/exhaustive-deps

  // les petits ronds suivent : celui du projet courant reste visible au milieu de leur rangée
  useEffect(() => {
    const el = petits.current, c = el?.children[cur] as HTMLElement | undefined;
    if (el && c && el.scrollWidth > el.clientWidth) el.scrollTo({ left: c.offsetLeft + c.offsetWidth / 2 - el.clientWidth / 2, behavior: doux() });
  }, [cur]);

  // clavier : flèches, Entrée, Échap ; le focus va sur « fermer » à l'ouverture
  useEffect(() => {
    fermer.current?.focus({ preventScroll: true });
    const touche = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
      else if (e.key === "ArrowRight" || e.key === "ArrowDown") { e.preventDefault(); suivant(1); }
      else if (e.key === "ArrowLeft" || e.key === "ArrowUp") { e.preventDefault(); suivant(-1); }
      else if (e.key === "Enter" && !(e.target as Element).closest?.("button")) ouvre(curRef.current);
    };
    document.addEventListener("keydown", touche);
    return () => document.removeEventListener("keydown", touche);
  }, [onClose]); // eslint-disable-line react-hooks/exhaustive-deps

  const p = projects[cur];
  if (!p) return null;
  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={t(lang, "tous les projets")}
      className="fixed inset-0 z-[60] flex flex-col bg-background animate-in fade-in duration-500"
      style={{ "--d": "min(calc(100svh - 240px), 84vw)" } as React.CSSProperties} // diamètre du gros rond du milieu : toute la hauteur libre
    >
      {/* en haut : où on en est, et fermer */}
      <div className="flex items-center justify-between px-4 pt-4 sm:px-6">
        <p className="font-mono text-[11px] uppercase tracking-[0.12em] text-muted-foreground">
          {t(lang, "tous les projets")} · {String(cur + 1).padStart(2, "0")} / {String(n).padStart(2, "0")}
        </p>
        <button ref={fermer} type="button" onClick={onClose} aria-label={t(lang, "fermer")} className="grid size-10 place-content-center rounded-full text-2xl font-light leading-none text-muted-foreground transition-colors hover:text-foreground">
          ×
        </button>
      </div>

      {/* les gros ronds : défilement natif aimanté sur chaque rond (fluide au doigt comme au pavé tactile) */}
      <div
        ref={piste}
        onPointerDown={(e) => {
          vise.current = null;
          if (e.pointerType !== "mouse" || e.button !== 0) return;
          tire.current = { x: e.clientX, gauche: e.currentTarget.scrollLeft, dernierX: e.clientX, t: e.timeStamp, v: 0, bouge: false, depart: curRef.current };
        }}
        onPointerMove={(e) => {
          const t = tire.current, el = e.currentTarget;
          if (!t) return;
          const dx = e.clientX - t.x;
          if (!t.bouge) {
            if (Math.abs(dx) < 5) return; // en dessous : un simple clic
            t.bouge = true;
            el.setPointerCapture(e.pointerId);
            setLibre(true);
          }
          el.scrollLeft = t.gauche - dx;
          const dt = Math.max(1, e.timeStamp - t.t);
          t.v = 0.7 * t.v + 0.3 * ((e.clientX - t.dernierX) / dt); // vitesse lissée, en px/ms
          t.dernierX = e.clientX;
          t.t = e.timeStamp;
        }}
        onPointerUp={(e) => {
          const t = tire.current, el = e.currentTarget;
          tire.current = null;
          if (!t?.bouge) return;
          aTire.current = true;
          setTimeout(() => { aTire.current = false; }, 0);
          // là où l'élan mènerait (≈ 250 ms de plus à la même vitesse, un rond au plus), puis le rond le plus proche
          const pas = (el.children[0] as HTMLElement).offsetWidth * 0.88;
          const elan = Math.max(-pas, Math.min(pas, -t.v * 250));
          const milieu = el.scrollLeft + elan + el.clientWidth / 2;
          let k = curRef.current, mieux = Infinity;
          [...el.children].forEach((c, i) => {
            const b = c as HTMLElement, d = Math.abs(b.offsetLeft + b.offsetWidth / 2 - milieu);
            if (d < mieux) { mieux = d; k = i; }
          });
          // un petit geste suffit, comme sur le plateau : tiré d'un sixième de rond, on passe au moins au suivant
          const dx = e.clientX - t.x;
          if (k === t.depart && Math.abs(dx) > pas / 6) k = t.depart - Math.sign(dx);
          va(k); // l'aimant revient quand ce rond arrive au milieu (voir maj)

        }}
        onPointerCancel={() => { tire.current = null; setLibre(false); }}
        className={cn(
          "no-scrollbar flex min-h-0 flex-1 cursor-grab select-none items-center overflow-x-auto overscroll-x-contain",
          libre ? "cursor-grabbing snap-none" : "snap-x snap-mandatory"
        )}
        style={{ paddingInline: "calc(50% - var(--d) * 0.44)" }} // le 1er et le dernier rond peuvent venir au milieu (marges de -6 %)
      >
        {projects.map((q, i) => (
          <div key={q.slug} className="shrink-0 snap-center" style={{ width: "var(--d)", height: "var(--d)", marginInline: "calc(var(--d) * -0.06)" }}>
            <button
              type="button"
              tabIndex={i === cur ? 0 : -1}
              aria-label={i === cur ? `ouvrir ${q.title}` : q.title}
              onClick={() => { if (aTire.current) return; if (i === cur) ouvre(i); else va(i); }}
              className={cn("group relative block size-full origin-center overflow-hidden rounded-full shadow-md will-change-[scale,opacity]", i === cur ? "cursor-pointer" : "cursor-grab")}
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={hd(q)}
                alt=""
                loading={Math.abs(i - cur) <= 2 ? "eager" : "lazy"}
                decoding="async"
                draggable={false}
                style={cadreDe(q)}
                className={cn("block size-full object-cover transition-transform duration-700", DOUX, i === cur && "group-hover:scale-105")}
              />
            </button>
          </div>
        ))}
      </div>

      {/* le projet du milieu : titre, année et thèmes (on entre en cliquant le gros rond) */}
      <div key={p.slug} className="px-4 pb-2 pt-3 text-center animate-in fade-in slide-in-from-bottom-1 duration-500">
        <p className="text-balance text-xl font-semibold leading-tight sm:text-2xl">{p.title}</p>
        <p className="mt-1 text-sm text-muted-foreground">{[p.text?.year, p.text?.themes?.map((x) => t(lang, x)).join(" · ")].filter(Boolean).join(" · ")}</p>
      </div>

      {/* les petits ronds : un par projet, celui où l'on est plus grand et cerclé */}
      <div ref={petits} className="no-scrollbar mx-auto flex max-w-full items-center gap-2 overflow-x-auto px-6 pb-[max(env(safe-area-inset-bottom),1.25rem)] pt-4 sm:gap-2.5">
        {projects.map((q, i) => (
          <button
            key={q.slug}
            type="button"
            aria-label={q.title}
            aria-current={i === cur ? "true" : undefined}
            title={q.title}
            onClick={() => va(i)}
            className={cn(
              "relative size-8 shrink-0 overflow-hidden rounded-full outline-offset-2 transition-[scale,opacity,box-shadow] duration-500 sm:size-10",
              DOUX,
              i === cur ? "scale-125 opacity-100 shadow-[0_0_0_2px_var(--background),0_0_0_3.5px_var(--foreground)]" : "opacity-45 hover:scale-110 hover:opacity-100"
            )}
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={q.cover.sm ?? q.cover.src} alt="" loading="lazy" decoding="async" draggable={false} style={cadreDe(q)} className="block size-full object-cover" />
          </button>
        ))}
      </div>
    </div>
  );
}
