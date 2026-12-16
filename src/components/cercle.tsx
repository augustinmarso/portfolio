"use client";

import { loc, t } from "@/lib/i18n";
import { useLang } from "@/lib/use-lang";

import { useRef, useState } from "react";
import Link from "next/link";
import type { Project } from "@/lib/projects";
import { SITE_DESCRIPTION } from "@/lib/site";
import { cn } from "@/lib/utils";
// recadrage carré de chaque couverture sur son objet (scripts/cadrage-carre.py)
import cadrage from "@/data/cadrage.json";

// Anneau des couvertures : un rond par projet, posé sur un cercle et qui tourne lentement sur lui-même,
// le texte du site au milieu ; au survol d'une image, le milieu montre le titre du projet.
export function Cercle({ projects, people = false, className }: { projects: Project[]; people?: boolean; className?: string }) {
  const lang = useLang();
  const [vu, setVu] = useState<Project | null>(null);
  // le titre reste un court instant après la sortie : pas de clignotement en glissant d'une image à sa voisine
  const sortie = useRef<ReturnType<typeof setTimeout>>(undefined);
  const entre = (p: Project) => { clearTimeout(sortie.current); setVu(p); };
  const sort = () => { clearTimeout(sortie.current); sortie.current = setTimeout(() => setVu(null), 250); };
  const n = projects.length;
  // diamètre de chaque rond (images recadrées sur l'objet), en fraction du diamètre de l'anneau : un petit vide entre chaque rond
  const cote = Math.min(0.15, ((2 * Math.PI * 0.42) / Math.max(n, 1)) * 0.88);

  return (
    <div className={cn("grid place-items-center overflow-hidden [container-type:size]", className)}>
      <div className="relative aspect-square [--d:min(92cqw,92cqh)]" style={{ width: "var(--d)" }}>
        {projects.map((p, i) => {
          const cadre = { objectPosition: (cadrage as Record<string, string>)[p.slug] };
          return (
            <Link
              key={p.slug}
              href={loc(lang, `/projets/${p.slug}`)}
              title={p.title}
              onMouseEnter={() => entre(p)}
              onMouseLeave={sort}
              onFocus={() => entre(p)}
              onBlur={sort}
              // place sur le cercle et zoom au survol : .cercle-tuile dans globals.css
              className="cercle-tuile group absolute left-1/2 top-1/2 block"
              style={{
                width: `calc(var(--d) * ${cote})`,
                height: `calc(var(--d) * ${cote})`,
                ["--a" as string]: `${(i / n) * 360}deg`,
                // chacun tourne sur lui-même, décalé de ses voisins (.cercle-tuile > span dans globals.css)
                ["--t" as string]: `${-(i * 7.3) % 40}s`,
              }}
            >
              <span className="relative block size-full overflow-hidden rounded-full shadow-sm">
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
            // le projet survolé : titre et année, sa grande phrase, puis le contexte et les thèmes
            <div className="flex max-w-full flex-col items-center gap-[clamp(4px,calc(var(--d)*0.012),10px)] text-balance">
              <p className="text-[clamp(14px,calc(var(--d)*0.035),22px)] font-semibold leading-tight">
                {vu.title}
                {vu.text?.year && <span className="block text-sm font-normal text-muted-foreground">{vu.text.year}</span>}
              </p>
              {vu.text?.accroche && <p className="text-[clamp(11px,calc(var(--d)*0.022),16px)] leading-snug">{vu.text.accroche}</p>}
              {vu.text?.context && <p className="text-[clamp(10px,calc(var(--d)*0.018),13px)] leading-snug text-muted-foreground">{vu.text.context}</p>}
              {!!vu.text?.themes?.length && <p className="text-[clamp(10px,calc(var(--d)*0.018),13px)] text-muted-foreground">{vu.text.themes.map((x) => t(lang, x)).join(" · ")}</p>}
            </div>
          ) : (
            <p className="text-balance text-[clamp(11px,calc(var(--d)*0.022),16px)] text-muted-foreground">{t(lang, SITE_DESCRIPTION)}</p>
          )}
        </div>
      </div>
    </div>
  );
}
