"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import type { Project } from "@/lib/projects";
import { deplace, depart, grille } from "@/lib/plateau";
import { cn } from "@/lib/utils";
// même recadrage carré que le cercle (scripts/cadrage-carre.py)
import cadrage from "@/data/cadrage.json";

const MEMOIRE = "plateau"; // clé sessionStorage des positions

// Plateau de jeu : chaque projet est une pastille ronde posée sur une grille. Un clic sur une pastille la
// déplace d'une case au hasard (haut, bas, gauche, droite) ; elle pousse celles qui sont devant elle.
// Une fois le déplacement fini, le projet s'ouvre. Le plateau garde ses positions le temps de la visite.
export function Plateau({ projects, className }: { projects: Project[]; className?: string }) {
  const zone = useRef<HTMLDivElement>(null);
  // la grille dépend de la forme de l'écran : calculée dans le navigateur, refaite si l'écran change de forme
  const [etat, setEtat] = useState<{ cols: number; rows: number; cases: number[] } | null>(null);
  // dernière pastille cliquée : son nom reste affiché (écrans tactiles, où il n'y a pas de survol)
  const [choisie, setChoisie] = useState<string | null>(null);
  const n = projects.length;
  const router = useRouter();
  const ouverture = useRef<ReturnType<typeof setTimeout>>(undefined); // projet en train de s'ouvrir : plus de clic
  useEffect(() => () => clearTimeout(ouverture.current), []);

  useEffect(() => {
    const z = zone.current;
    if (!z) return;
    const ro = new ResizeObserver(() => {
      if (!z.clientWidth || !z.clientHeight) return;
      const { cols, rows } = grille(n, z.clientWidth / z.clientHeight);
      setEtat((o) => {
        if (o && o.cols === cols && o.rows === rows) return o;
        // positions gardées d'une page à l'autre (on revient d'un projet : le plateau n'a pas bougé)
        try {
          const garde = JSON.parse(sessionStorage.getItem(MEMOIRE) ?? "null");
          if (garde && garde.cols === cols && garde.rows === rows && garde.cases.length === n) return garde;
        } catch {}
        return { cols, rows, cases: depart(n, cols * rows) };
      });
    });
    ro.observe(z);
    return () => ro.disconnect();
  }, [n]);

  return (
    <div ref={zone} className={cn("grid place-items-center [container-type:size]", className)}>
      {etat && (
        <div
          className="relative"
          style={{ width: `min(100cqw, calc(100cqh * ${etat.cols / etat.rows}))`, aspectRatio: `${etat.cols} / ${etat.rows}` }}
        >
          {projects.map((p, i) => {
            const cadre = { objectPosition: (cadrage as Record<string, string>)[p.slug] };
            const c = etat.cases[i];
            const col = c % etat.cols, row = Math.floor(c / etat.cols);
            return (
              <div
                key={p.slug}
                className={cn(
                  "group absolute left-0 top-0 transition-transform duration-300 ease-[cubic-bezier(0.23,1,0.32,1)] hover:z-10 focus-within:z-10 motion-reduce:transition-none",
                  choisie === p.slug && "[@media(hover:none)]:z-10"
                )}
                style={{
                  width: `${100 / etat.cols}%`,
                  height: `${100 / etat.rows}%`,
                  transform: `translate(${col * 100}%, ${row * 100}%)`,
                }}
              >
                <button
                  type="button"
                  aria-label={`Déplacer la pastille ${p.title} et ouvrir le projet`}
                  onClick={() => {
                    if (ouverture.current) return;
                    setChoisie(p.slug);
                    const suite = { ...etat, cases: deplace(etat.cases, etat.cols, etat.rows, i) };
                    setEtat(suite);
                    try {
                      sessionStorage.setItem(MEMOIRE, JSON.stringify(suite));
                    } catch {}
                    // le projet s'ouvre quand la pastille a fini de glisser (300 ms, voir la transition plus haut)
                    ouverture.current = setTimeout(() => router.push(`/projets/${p.slug}`), 380);
                  }}
                  className="absolute inset-[9%] cursor-pointer overflow-hidden rounded-full shadow-sm outline-offset-2 transition-transform duration-200 ease-out active:scale-95 group-hover:scale-110 motion-reduce:transition-none"
                >
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={p.cover.sm ?? p.cover.src} alt="" decoding="async" draggable={false} style={cadre} className="block size-full object-cover" />
                  {/* même survol que sur l'index : l'image avec la personne */}
                  {p.hover && (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={p.hover.sm ?? p.hover.src}
                      alt=""
                      loading="lazy"
                      decoding="async"
                      draggable={false}
                      style={cadre}
                      className="pointer-events-none absolute inset-0 size-full object-cover opacity-0 transition-opacity duration-300 ease-out group-hover:opacity-100 group-focus-within:opacity-100"
                    />
                  )}
                </button>
                <Link
                  href={`/projets/${p.slug}`}
                  prefetch={false}
                  className={cn(
                    "pointer-events-none absolute whitespace-nowrap bg-background px-1.5 py-0.5 text-xs font-semibold opacity-0 transition-opacity duration-150 hover:underline group-hover:pointer-events-auto group-hover:opacity-100 group-focus-within:pointer-events-auto group-focus-within:opacity-100",
                    // le nom reste dans l'écran : calé à gauche ou à droite sur les bords, au-dessus sur la dernière rangée
                    col === 0 ? "left-0" : col === etat.cols - 1 ? "right-0" : "left-1/2 -translate-x-1/2",
                    row === etat.rows - 1 ? "bottom-[96%]" : "top-[96%]",
                    // sans survol (tactile), le nom de la dernière pastille touchée reste affiché
                    choisie === p.slug && "[@media(hover:none)]:pointer-events-auto [@media(hover:none)]:opacity-100"
                  )}
                >
                  {p.title} →
                </Link>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
