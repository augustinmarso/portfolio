"use client";

import { useEffect, useRef, type ReactNode } from "react";

// Colonne de texte collante : plus haute que l'écran, elle défile avec la page puis se cale par le bas (aucun texte coupé).
export function ColonneCollante({ className, children }: { className?: string; children: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const place = () => {
      el.style.top = `${Math.min(84, window.innerHeight - el.offsetHeight - 64)}px`;
    };
    place();
    const ro = new ResizeObserver(place);
    ro.observe(el);
    window.addEventListener("resize", place);
    return () => {
      ro.disconnect();
      window.removeEventListener("resize", place);
    };
  }, []);
  return (
    <div ref={ref} className={className}>
      {children}
    </div>
  );
}
