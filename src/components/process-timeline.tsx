"use client";

import { useEffect, useRef, type CSSProperties, type ReactNode } from "react";
import { cn } from "@/lib/utils";

// une seule couleur pour toute la frise : ronds, trait rempli, rond qui chasse.
// Pleine (pas transparente) pour que le trait fin ait exactement le même gris que les ronds.
const COULEUR = "color-mix(in oklab, var(--foreground) 32%, var(--background))";
const TEINTE = "bg-(--frise)";

// Frise du processus : un trait vertical se remplit au fil du défilement et chaque rond
// ([data-dot] dans les étapes) se valide quand le trait l'atteint ; à ce moment, un double du rond validé
// descend le trait et vient chasser le suivant, comme les ronds du plateau qui se poussent.
// Mis à jour directement dans le DOM, sans rendu React, pour rester fluide.
export function ProcessTimeline({ children, className }: { children: ReactNode; className?: string }) {
  const list = useRef<HTMLOListElement>(null);
  const fill = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    const el = list.current;
    if (!el) return;
    const dots = [...el.querySelectorAll<HTMLElement>("[data-dot]")];
    const calme = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let premier = true; // au chargement, les ronds déjà validés ne lancent pas de lumière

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

    let frame = 0;
    const update = () => {
      frame = 0;
      const r = el.getBoundingClientRect();
      // la pointe du trait suit une ligne placée un peu au-dessus du milieu de l'écran
      const tip = Math.min(r.height, Math.max(0, window.innerHeight * 0.55 - r.top));
      if (fill.current) fill.current.style.height = `${tip}px`;
      dots.forEach((d, i) => {
        const b = d.getBoundingClientRect();
        const fait = b.top + b.height / 2 - r.top <= tip;
        if (fait && !d.hasAttribute("data-done") && !premier) chasse(i);
        d.toggleAttribute("data-done", fait);
      });
      premier = false;
    };
    const onScroll = () => {
      if (!frame) frame = requestAnimationFrame(update);
    };
    update();
    // un dérouleur de planches qui s'ouvre change la hauteur de la frise
    const resize = new ResizeObserver(onScroll);
    resize.observe(el);
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll);
    return () => {
      cancelAnimationFrame(frame);
      resize.disconnect();
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
    };
  }, []);

  return (
    <ol ref={list} className={cn("relative grid gap-28 pl-12 sm:gap-36 sm:pl-24", className)} style={{ "--frise": COULEUR } as CSSProperties}>
      <span aria-hidden className="absolute bottom-0 left-[15px] top-4 w-0.5 bg-foreground/[0.07] sm:left-[19px]">
        <span ref={fill} className={cn("block w-full", TEINTE)} style={{ height: 0 }} />
      </span>
      {children}
    </ol>
  );
}

// Rond d'une étape : petit et clair, vide tant que le trait ne l'a pas atteint, plein et coché ensuite.
// Centré sur le trait (left 15 px / 19 px + 1 px de demi-largeur).
export function TimelineDot() {
  return (
    <span
      data-dot
      aria-hidden
      className={cn(
        "group/dot absolute -left-[42px] top-[14px] grid size-5 place-items-center rounded-full border-[1.5px] border-(--frise) bg-background transition-colors duration-500 sm:-left-[88px] sm:top-4 sm:size-6",
        "data-done:bg-(--frise)"
      )}
    >
      {/* la coche se dessine d'un trait quand le rond est validé */}
      <svg viewBox="0 0 24 24" className="size-3 fill-none stroke-background stroke-[3] sm:size-3.5">
        <path
          d="M5 12.5l4.5 4.5L19 7.5"
          pathLength={1}
          strokeLinecap="round"
          strokeLinejoin="round"
          className="opacity-0 transition-[stroke-dashoffset,opacity] duration-500 [stroke-dasharray:1] [stroke-dashoffset:1] group-data-done/dot:opacity-100 group-data-done/dot:delay-150 group-data-done/dot:[stroke-dashoffset:0]"
        />
      </svg>
    </span>
  );
}
