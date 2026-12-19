"use client";

import { useEffect, useRef, type CSSProperties, type ReactNode } from "react";
import { cn } from "@/lib/utils";

// une seule couleur pour toute la frise : ronds et coches.
// Pleine (pas transparente) pour garder exactement le même gris partout.
const COULEUR = "color-mix(in oklab, var(--foreground) 32%, var(--background))";

// Frise du processus, sans trait entre les étapes (demande d'Augustin). Chaque rond ([data-dot] dans les étapes) se coche
// comme une liste de choses à faire : rien ne se coche ni n'avance tout seul au défilement, c'est le visiteur qui
// clique, et la case se coche sur place (demandes d'Augustin). Les étapes cochées sont gardées dans le navigateur
// du visiteur. État posé directement dans le DOM, sans rendu React.
export function ProcessTimeline({ children, className }: { children: ReactNode; className?: string }) {
  const list = useRef<HTMLOListElement>(null);

  useEffect(() => {
    const el = list.current;
    if (!el) return;
    const dots = [...el.querySelectorAll<HTMLElement>("[data-dot]")];
    const CLE = "frise-coche";
    const calme = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    // cocher / décocher : l'état est porté par le rond (data-done) et dit aux lecteurs d'écran (aria-pressed)
    const pose = (d: HTMLElement, oui: boolean) => {
      d.toggleAttribute("data-done", oui);
      d.setAttribute("aria-pressed", String(oui));
    };
    let coches: unknown = [];
    try {
      coches = JSON.parse(localStorage.getItem(CLE) ?? "[]");
    } catch {} // stockage refusé ou abîmé : on repart de zéro
    dots.forEach((d, i) => pose(d, Array.isArray(coches) && coches.includes(i)));
    // la prochaine étape à cocher (la première encore vide) lance une petite onde : elle invite au clic
    const invite = () => {
      const k = dots.findIndex((d) => !d.hasAttribute("data-done"));
      dots.forEach((d, i) => d.toggleAttribute("data-suivant", i === k));
    };
    invite();
    const clic = (e: MouseEvent) => {
      const d = (e.target as Element).closest<HTMLElement>("[data-dot]");
      const i = d ? dots.indexOf(d) : -1;
      if (!d || i < 0) return;
      const oui = !d.hasAttribute("data-done");
      pose(d, oui);
      invite();
      try {
        localStorage.setItem(CLE, JSON.stringify(dots.flatMap((x, k) => (x.hasAttribute("data-done") ? [k] : []))));
      } catch {}
      if (!oui || calme) return;
      // la case se coche sur place, avec un tout petit rebond (rien ne tombe vers l'étape suivante : demande d'Augustin)
      d.animate([{ scale: 1 }, { scale: 1.2 }, { scale: 1 }], { duration: 320, easing: "cubic-bezier(0.22, 1, 0.36, 1)" });
      d.querySelector("path")?.animate([{ strokeDashoffset: 1 }, { strokeDashoffset: 0 }], { duration: 320, easing: "ease-out" }); // la coche se dessine d'un trait
    };
    el.addEventListener("click", clic);
    return () => {
      el.removeEventListener("click", clic);
    };
  }, []);

  return (
    <ol ref={list} className={cn("relative grid gap-28 pl-12 sm:gap-36 sm:pl-24", className)} style={{ "--frise": COULEUR } as CSSProperties}>
      {children}
    </ol>
  );
}

// Rond d'une étape : une case à cocher ronde, comme dans une liste de choses à faire.
// Pour donner envie de cliquer : une coche en filigrane montre déjà ce qui va se passer, elle s'affirme au survol
// (le contour fonce, le rond grossit), et la prochaine étape à cocher lance une petite onde (data-suivant).
// Cochée : rond plein, coche couleur du fond ; un second clic la décoche.
// L'état (data-done, aria-pressed, data-suivant) est posé par ProcessTimeline, pas par React.
export function TimelineDot({ label }: { label: string }) {
  return (
    <button
      type="button"
      data-dot
      aria-label={label}
      title={label}
      className={cn(
        // after : zone de clic plus large que le rond (doigt)
        "group/dot absolute -left-[44px] top-3 grid size-6 cursor-pointer place-items-center rounded-full border-[1.5px] border-(--frise) bg-background outline-offset-2 transition-[background-color,border-color,scale] duration-300 ease-out after:absolute after:-inset-3 hover:scale-115 hover:border-foreground active:scale-95 sm:-left-[90px] sm:top-3.5 sm:size-7",
        "data-done:border-(--frise) data-done:bg-(--frise)",
        // l'onde : un anneau posé sur le contour, qui s'élargit en s'effaçant
        "data-suivant:before:absolute data-suivant:before:-inset-[1.5px] data-suivant:before:rounded-full data-suivant:before:border-[1.5px] data-suivant:before:border-(--frise) data-suivant:before:animate-[ping_2.4s_cubic-bezier(0,0,0.2,1)_infinite] motion-reduce:before:hidden"
      )}
    >
      <svg aria-hidden viewBox="0 0 24 24" className="size-3.5 fill-none stroke-(--frise) stroke-[3] opacity-45 transition-[stroke,opacity] duration-300 group-hover/dot:stroke-foreground group-hover/dot:opacity-100 group-data-done/dot:stroke-background group-data-done/dot:opacity-100 sm:size-4">
        <path d="M5 12.5l4.5 4.5L19 7.5" pathLength={1} strokeLinecap="round" strokeLinejoin="round" className="[stroke-dasharray:1]" />
      </svg>
    </button>
  );
}
