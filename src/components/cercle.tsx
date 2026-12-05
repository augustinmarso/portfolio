"use client";

import { useState } from "react";
import Link from "next/link";
import type { Project } from "@/lib/projects";
import { SITE_DESCRIPTION } from "@/lib/site";
import { cn } from "@/lib/utils";
// recadrage carré de chaque couverture sur son objet (scripts/cadrage-carre.py)
import cadrage from "@/data/cadrage.json";

// Anneau des couvertures : une image par projet, posée sur un cercle et tournée dans son sens,
// le texte du site au milieu ; au survol d'une image, le milieu montre le titre du projet.
export function Cercle({ projects, people = false, className }: { projects: Project[]; people?: boolean; className?: string }) {
  const [vu, setVu] = useState<Project | null>(null);
  const n = projects.length;
  // côté de chaque image (toutes carrées, recadrées), en fraction du diamètre : un vide entre chaque image
  const cote = Math.min(0.1, ((2 * Math.PI * 0.42) / Math.max(n, 1)) * 0.6);

  return (
    <div className={cn("grid place-items-center overflow-hidden [container-type:size]", className)}>
      <div className="relative aspect-square [--d:min(92cqw,92cqh)]" style={{ width: "var(--d)" }}>
        {projects.map((p, i) => {
          const cadre = { objectPosition: (cadrage as Record<string, string>)[p.slug] };
          return (
            <Link
              key={p.slug}
              href={`/projets/${p.slug}`}
              title={p.title}
              onMouseEnter={() => setVu(p)}
              onMouseLeave={() => setVu(null)}
              onFocus={() => setVu(p)}
              onBlur={() => setVu(null)}
              className="group absolute left-1/2 top-1/2 block hover:z-10 focus-visible:z-10"
              style={{
                width: `calc(var(--d) * ${cote})`,
                height: `calc(var(--d) * ${cote})`,
                // haut de l'image tourné vers l'extérieur, comme sur un cadran
                transform: `translate(-50%, -50%) rotate(${(i / n) * 360}deg) translateY(calc(var(--d) * -0.42))`,
              }}
            >
              <span className="relative block size-full overflow-hidden shadow-sm transition-transform duration-300 ease-out group-hover:scale-125 group-focus-visible:scale-125">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={p.cover.sm ?? p.cover.src} alt={p.title} loading="lazy" decoding="async" draggable={false} style={cadre} className="block size-full object-cover" />
                {/* même survol que sur l'index : l'autre image de la paire (objet seul / avec la personne), même cadrage */}
                {p.hover && (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={p.hover.sm ?? p.hover.src}
                    alt=""
                    loading="lazy"
                    decoding="async"
                    draggable={false}
                    style={cadre}
                    className={cn(
                      "pointer-events-none absolute inset-0 size-full object-cover transition-opacity duration-300 ease-out",
                      people
                        ? "opacity-100 group-hover:opacity-0 group-focus-visible:opacity-0"
                        : "opacity-0 group-hover:opacity-100 group-focus-visible:opacity-100"
                    )}
                  />
                )}
              </span>
            </Link>
          );
        })}

        <div className="pointer-events-none absolute inset-[22%] grid place-items-center text-center">
          {vu ? (
            <p className="text-balance text-[clamp(14px,calc(var(--d)*0.035),22px)] font-semibold">
              {vu.title}
              {vu.text?.year && <span className="block text-sm font-normal text-muted-foreground">{vu.text.year}</span>}
            </p>
          ) : (
            <p className="text-balance text-[clamp(11px,calc(var(--d)*0.022),16px)] text-muted-foreground">{SITE_DESCRIPTION}</p>
          )}
        </div>
      </div>
    </div>
  );
}
