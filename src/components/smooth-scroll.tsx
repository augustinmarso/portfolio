"use client";

import { useEffect } from "react";
import { usePathname } from "next/navigation";
import Lenis from "lenis";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import "lenis/dist/lenis.css";

gsap.registerPlugin(ScrollTrigger);

let lenis: Lenis | null = null;

// Défile jusqu'à un élément en glissant comme le reste du site (sous la barre du haut).
export function scrollToElement(el: HTMLElement, offset = -72) {
  if (lenis) lenis.scrollTo(el, { offset, duration: 1.6 });
  else window.scrollTo({ top: el.getBoundingClientRect().top + window.scrollY + offset, behavior: "smooth" });
}

// Défilement lent et fluide sur tout le site (inertie à la molette).
// Les zones qui gèrent leur propre molette portent l'attribut data-lenis-prevent.
export function SmoothScroll() {
  const pathname = usePathname();

  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    lenis = new Lenis({
      lerp: 0.055, // plus la valeur est basse, plus le défilement glisse longtemps
      wheelMultiplier: 0.85,
      touchMultiplier: 1,
      prevent: (node) => !!node.closest?.("[data-lenis-prevent]"),
    });
    lenis.on("scroll", ScrollTrigger.update);
    const raf = (time: number) => lenis?.raf(time * 1000);
    gsap.ticker.add(raf);
    gsap.ticker.lagSmoothing(0);
    // Liens vers un endroit de la page (#…) : on glisse jusqu'à lui au lieu de sauter.
    // Laissés de côté : les liens déjà pris en charge (sommaire de « pourquoi ») et les clics avec une touche (nouvel onglet).
    const ancre = (e: MouseEvent) => {
      const href = (e.target as Element).closest?.("a[href^='#']")?.getAttribute("href");
      const cible = href && document.getElementById(decodeURIComponent(href.slice(1)));
      if (!cible || e.defaultPrevented || e.button || e.metaKey || e.ctrlKey || e.shiftKey) return;
      e.preventDefault();
      history.pushState(null, "", href);
      scrollToElement(cible, 0); // la marge au-dessus est déjà dans la page (scroll-mt)
    };
    document.addEventListener("click", ancre);
    // Barre de défilement attrapée (ou touches du clavier) pendant que la page glisse encore : Lenis ramenait la page
    // en arrière à chaque image. Dès que la page n'est plus là où Lenis l'a posée, on arrête le glissement sur place.
    const reprise = () => {
      if (lenis?.isScrolling === "smooth" && Math.abs(window.scrollY - lenis.animatedScroll) > 2) lenis.scrollTo(window.scrollY, { immediate: true, force: true });
    };
    window.addEventListener("scroll", reprise, { passive: true });
    return () => {
      window.removeEventListener("scroll", reprise);
      document.removeEventListener("click", ancre);
      gsap.ticker.remove(raf);
      lenis?.destroy();
      lenis = null;
    };
  }, []);

  // Nouvelle page : on repart du haut, sans glisser.
  useEffect(() => {
    lenis?.scrollTo(0, { immediate: true });
  }, [pathname]);

  return null;
}
