"use client";

import { useEffect, useState } from "react";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/utils";

// Écran de chargement, seulement à l'arrivée sur le site (il fait partie du HTML de départ, donc il s'affiche avant
// même le JavaScript) : un squelette, des blocs gris à la place de ce qui arrive. L'en-tête, lui, est déjà là, au-dessus.
// Disparaît en fondu dès que la page est chargée (au moins 0,4 s, au plus 3 s) ; sans JavaScript, un fondu CSS le retire.

const GRIS = "bg-foreground/10";

// une ligne de texte : la hauteur de ligne du vrai texte, le bloc au milieu
function Ligne({ l, className }: { l: string; className?: string }) {
  return <span className={cn("flex h-[1lh] items-center", className)}><i className={cn("block h-[0.75em] max-w-full", GRIS, l)} /></span>;
}

// accueil : mêmes marges et mêmes tailles que la vue dinosaure (dinosaure.tsx)
function Jeu() {
  return (
    <div className="flex flex-col items-center px-4 pt-7 sm:px-20 sm:pt-9">
      <div className="relative h-[150px] w-full max-w-[600px]">
        <i className={cn("absolute left-0 top-[95px] block h-[43px] w-[44px]", GRIS)} />
      </div>
      <div className="w-full max-w-[600px] pt-1 text-[13px] leading-normal sm:pt-3 sm:text-[15px] sm:leading-relaxed">
        <Ligne l="w-[87vw] sm:w-[497px]" className="mb-2 text-[4.2vw] sm:mb-3 sm:text-2xl" />
        <Ligne l="w-[168px]" className="mb-4 mt-2 text-xs sm:mb-7 sm:mt-3" />
        <Ligne l="w-[240px] sm:w-[568px]" className="sm:mb-6" />
        <Ligne l="w-[246px]" className="mb-4 sm:hidden" />
        <Ligne l="w-[88vw] sm:w-[444px]" className="max-sm:text-[2.75vw]" />
      </div>
      {/* le haut du grand carré, qui dépasse en bas de l'écran */}
      <i className={cn("absolute bottom-0 left-[calc((100vw-var(--c))/2)] block h-[70px] w-[var(--c)] [--c:min(100vw,max(100dvh-9.5rem,16rem))] lg:[@media(min-aspect-ratio:7/5)]:left-[calc((100vw-var(--c))*.3)] lg:[@media(min-aspect-ratio:7/5)]:h-[14.5rem] lg:[@media(min-aspect-ratio:7/5)]:[--c:calc(100dvh-4rem)]", GRIS)} />
    </div>
  );
}

// page projet : les textes à gauche, la phrase et les images à droite ; téléphone : la phrase, puis les textes
function Projet() {
  return (
    <div className="flex flex-col gap-12 px-4 pt-[6.25rem] sm:px-6 lg:flex-row lg:gap-28 lg:pt-8">
      <div className="order-2 w-full shrink-0 lg:order-1 lg:w-[373px]">
        <Ligne l="w-40" className="mb-3 text-5xl" />
        <Ligne l="w-[212px]" className="mb-10" />
        {["w-24", "w-64", "w-72", "w-20"].map((l, i) => <Ligne key={i} l={l} className="mb-2 text-sm" />)}
        <div className="mt-12 leading-relaxed">{["w-full", "w-11/12", "w-full", "w-10/12", "w-full", "w-2/3"].map((l, i) => <Ligne key={i} l={l} />)}</div>
      </div>
      <div className="order-1 min-w-0 flex-1 lg:order-2">
        <div className="flex flex-col text-4xl lg:items-center lg:pb-20 lg:pt-20 lg:text-5xl">{["w-10/12", "w-11/12", "w-3/4", "w-10/12"].map((l, i) => <Ligne key={i} l={l} className="w-full lg:justify-center" />)}</div>
        <div className="hidden gap-2 lg:flex"><i className={cn("h-96 w-2/5", GRIS)} /><i className={cn("h-96 flex-1", GRIS)} /></div>
      </div>
    </div>
  );
}

// cv, contact et autres pages de texte
function Texte() {
  return (
    <div className="flex flex-col gap-14 px-4 pt-24 sm:px-6 sm:pt-14 lg:flex-row lg:gap-28">
      <div className="w-full leading-relaxed lg:w-[330px]">{["w-40", "w-52", "w-72", "w-0", "w-60", "w-36", "w-44"].map((l, i) => <Ligne key={i} l={l} />)}</div>
      <div className="min-w-0 flex-1">
        {[0, 1, 2].map((k) => (
          <div key={k} className="mb-14 leading-relaxed">
            <Ligne l="w-48" className="mb-3 text-2xl" />
            <Ligne l="w-80" /><Ligne l="w-[30rem]" /><Ligne l="w-64" />
          </div>
        ))}
      </div>
    </div>
  );
}

const image = () => new Promise((r) => requestAnimationFrame(r));

export function LoadingScreen() {
  const [hidden, setHidden] = useState(false);
  const [gone, setGone] = useState(false);
  const chemin = usePathname().replace(/^\/en(?=\/|$)/, "").replace(/\/$/, "");
  const [accueil] = useState(chemin === ""); // la page d'arrivée

  useEffect(() => {
    const t0 = performance.now();
    let done = false;
    const finish = () => {
      if (done) return;
      done = true;
      const wait = Math.max(0, 400 - (performance.now() - t0));
      window.setTimeout(() => {
        setHidden(true);
        window.setTimeout(() => setGone(true), 400);
      }, wait);
    };
    // accueil : le jeu et sa typo arrivent après la page, le squelette les attend (sauf pour une autre vue, /?vue=…)
    const pret = async () => {
      if (accueil && !new URLSearchParams(window.location.search).has("vue")) {
        while (!done && !document.querySelector("section canvas")) await image();
        await document.fonts.load('16px "Press Start 2P"').catch(() => {});
      }
      finish();
    };
    if (document.readyState === "complete") pret();
    else window.addEventListener("load", pret, { once: true });
    const cap = window.setTimeout(finish, 3000); // jamais plus de 3 s, même si une image traîne
    return () => {
      window.removeEventListener("load", pret);
      window.clearTimeout(cap);
    };
  }, [accueil]);

  if (gone) return null;
  return (
    <div
      aria-hidden
      className={cn(
        "loading-screen fixed inset-0 z-40 overflow-hidden bg-background pt-12 transition-opacity duration-300 ease-out sm:pt-[52px]",
        hidden && "pointer-events-none opacity-0"
      )}
    >
      <div className="animate-pulse motion-reduce:animate-none">
        {accueil ? <Jeu /> : chemin.startsWith("/projets/") ? <Projet /> : <Texte />}
      </div>
    </div>
  );
}
