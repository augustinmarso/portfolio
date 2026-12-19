"use client";

import { useEffect, useRef, type CSSProperties, type ReactNode } from "react";
import { cn } from "@/lib/utils";

// une seule couleur pour toute la frise : ronds, trait rempli, rond qui chasse.
// Pleine (pas transparente) pour que le trait fin ait exactement le même gris que les ronds.
const COULEUR = "color-mix(in oklab, var(--foreground) 32%, var(--background))";
const TEINTE = "bg-(--frise)";

// Frise du processus : un trait vertical fixe relie les étapes. Chaque rond ([data-dot] dans les étapes) se coche
// comme une liste de choses à faire : rien ne se coche ni n'avance tout seul au défilement, c'est le visiteur qui
// clique (demande d'Augustin). Quand on coche une étape, un double du rond descend le trait et vient chasser le
// suivant, comme les ronds du plateau. Les étapes cochées sont gardées dans le navigateur du visiteur.
// Mis à jour directement dans le DOM, sans rendu React, pour rester fluide.
export function ProcessTimeline({ children, className }: { children: ReactNode; className?: string }) {
  const list = useRef<HTMLOListElement>(null);

  useEffect(() => {
    const el = list.current;
    if (!el) return;
    const dots = [...el.querySelectorAll<HTMLElement>("[data-dot]")];
    const CLE = "frise-coche";
    const calme = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    const centre = (d: HTMLElement) => {
      const r = el.getBoundingClientRect(), b = d.getBoundingClientRect();
      return { x: b.left + b.width / 2 - r.left, y: b.top + b.height / 2 - r.top, w: b.width };
    };
    const ajoute = (classes: string, x: number, y: number, w: number, h: number) => {
      const n = document.createElement("span");
      n.setAttribute("aria-hidden", "");
      n.className = `pointer-events-none absolute left-0 top-0 ${classes}`;
      Object.assign(n.style, { width: `${w}px`, height: `${h}px`, marginLeft: `${x - w / 2}px`, marginTop: `${y - h}px` });
      el.appendChild(n);
      return n;
    };
    // une onde qui s'échappe d'un rond
    const onde = (d: HTMLElement) => {
      const c = centre(d);
      const n = ajoute("rounded-full border-[1.5px] border-(--frise)", c.x, c.y + c.w / 2, c.w, c.w);
      n.animate([{ scale: 1, opacity: 0.9 }, { scale: 2.6, opacity: 0 }], { duration: 900, easing: "cubic-bezier(0.22, 1, 0.36, 1)" })
        .finished.then(() => n.remove(), () => n.remove()); // annulée (page quittée) : on range aussi
    };
    // comme les ronds du plateau qui se poussent : un double du rond validé descend le trait,
    // de plus en plus vite, et vient chasser le rond suivant (il recule d'un coup puis revient), avec une onde
    const chasse = (i: number) => {
      if (calme) return;
      const suivant = dots[i + 1];
      if (!suivant) return onde(dots[i]);
      const a = centre(dots[i]), b = centre(suivant);
      const boule = ajoute(`rounded-full ${TEINTE}`, a.x, a.w / 2, a.w, a.w);
      boule
        .animate([{ translate: `0 ${a.y}px` }, { translate: `0 ${b.y - b.w}px` }], {
          duration: Math.min(1100, 350 + (b.y - a.y) * 0.6),
          easing: "cubic-bezier(0.55, 0, 0.9, 0.5)", // accélère jusqu'au choc
        })
        .finished.then(() => {
          onde(suivant);
          // le rond chassé recule, et le double se pose à sa place avant de s'effacer
          suivant.animate([{ translate: "0 0" }, { translate: "0 14px", offset: 0.25 }, { translate: "0 0" }], {
            duration: 650,
            easing: "cubic-bezier(0.22, 1, 0.36, 1)",
          });
          return boule.animate([{ translate: `0 ${b.y - b.w}px`, opacity: 1 }, { translate: `0 ${b.y - b.w * 0.6}px`, opacity: 0 }], { duration: 220, easing: "ease-out" }).finished;
        })
        .catch(() => {})
        .finally(() => boule.remove());
    };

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
    const clic = (e: MouseEvent) => {
      const d = (e.target as Element).closest<HTMLElement>("[data-dot]");
      const i = d ? dots.indexOf(d) : -1;
      if (!d || i < 0) return;
      const oui = !d.hasAttribute("data-done");
      pose(d, oui);
      try {
        localStorage.setItem(CLE, JSON.stringify(dots.flatMap((x, k) => (x.hasAttribute("data-done") ? [k] : []))));
      } catch {}
      if (!oui || calme) return;
      d.animate([{ scale: 1 }, { scale: 1.35 }, { scale: 1 }], { duration: 380, easing: "cubic-bezier(0.22, 1, 0.36, 1)" });
      chasse(i);
    };
    el.addEventListener("click", clic);
    return () => {
      el.removeEventListener("click", clic);
    };
  }, []);

  return (
    <ol ref={list} className={cn("relative grid gap-28 pl-12 sm:gap-36 sm:pl-24", className)} style={{ "--frise": COULEUR } as CSSProperties}>
      <span aria-hidden className="absolute bottom-0 left-[15px] top-4 w-0.5 bg-foreground/[0.07] sm:left-[19px]" />
      {children}
    </ol>
  );
}

// Rond d'une étape : une case à cocher ronde, comme dans une liste de choses à faire. Vide tant qu'on n'a pas cliqué,
// pleine avec une coche qui se dessine ensuite ; un second clic la décoche.
// Centré sur le trait (left 15 px / 19 px + 1 px de demi-largeur).
// L'état (data-done, aria-pressed) est posé par ProcessTimeline, pas par React.
export function TimelineDot({ label }: { label: string }) {
  return (
    <button
      type="button"
      data-dot
      aria-label={label}
      title={label}
      className={cn(
        // after : zone de clic plus large que le rond (doigt)
        "group/dot absolute -left-[42px] top-[14px] grid size-5 cursor-pointer place-items-center rounded-full border-[1.5px] border-(--frise) bg-background outline-offset-2 transition-[background-color,scale] duration-300 ease-out after:absolute after:-inset-3 hover:scale-115 active:scale-95 sm:-left-[88px] sm:top-4 sm:size-6",
        "data-done:bg-(--frise)"
      )}
    >
      {/* la coche se dessine d'un trait quand on coche */}
      <svg aria-hidden viewBox="0 0 24 24" className="size-3 fill-none stroke-background stroke-[3] sm:size-3.5">
        <path
          d="M5 12.5l4.5 4.5L19 7.5"
          pathLength={1}
          strokeLinecap="round"
          strokeLinejoin="round"
          className="opacity-0 transition-[stroke-dashoffset,opacity] duration-300 [stroke-dasharray:1] [stroke-dashoffset:1] group-data-done/dot:opacity-100 group-data-done/dot:[stroke-dashoffset:0]"
        />
      </svg>
    </button>
  );
}
