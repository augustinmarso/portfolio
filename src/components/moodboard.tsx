"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import type { Project } from "@/lib/projects";
import { cn } from "@/lib/utils";

// Agglomérat des couvertures : une image par projet, serrées au milieu de l'écran, de forme ovale et bosselée.
// Il ne se déplace pas ; on zoome à la molette ou en pinçant, autour du pointeur.

const GAP = 0.03; // marge autour de chaque image, en largeur de colonne

type Tile = { slug: string; title: string; src: string; survol?: string; x: number; y: number; h: number };

// Les images sont rangées en colonnes de même largeur ; la hauteur de chaque colonne suit le profil
// d'une ellipse et les colonnes sont centrées en hauteur : l'ensemble dessine un ovale dont le bord
// ondule, puisque les images n'ont pas toutes la même hauteur.
function layout(projects: Project[]) {
  // une seule image par projet : sa couverture (rien de l'intérieur des projets)
  const imgs = projects.map((p) => ({ p, src: p.cover.src, survol: p.hover?.src, r: p.cover.height / p.cover.width }));
  const total = imgs.reduce((s, i) => s + i.r, 0);
  // nombre de colonnes pour un ovale environ 1,4 fois plus large que haut
  const cols = Math.max(3, Math.round(Math.sqrt(1.78 * total)));
  const profil = Array.from({ length: cols }, (_, i) => Math.sqrt(1 - (((i + 0.5) / cols) * 2 - 1) ** 2));
  const somme = profil.reduce((a, b) => a + b, 0);
  const colonnes: (typeof imgs)[] = profil.map(() => []);
  let c = 0, h = 0;
  for (const im of imgs) {
    const cible = (total * profil[c]) / somme;
    if (c < cols - 1 && h + im.r / 2 > cible) { c++; h = 0; }
    colonnes[c].push(im);
    h += im.r;
  }
  const hauteurs = colonnes.map((col) => col.reduce((s, i) => s + i.r, 0));
  // petit décalage fixe par colonne : des bosses en plus
  const decal = colonnes.map((_, i) => (((i * 37) % 7) - 3) * 0.05);
  const haut = Math.min(...hauteurs.map((hh, i) => -hh / 2 + decal[i]));
  const bas = Math.max(...hauteurs.map((hh, i) => hh / 2 + decal[i]));
  const tiles: Tile[] = [];
  colonnes.forEach((col, i) => {
    let y = -hauteurs[i] / 2 + decal[i] - haut;
    for (const im of col) {
      tiles.push({ slug: im.p.slug, title: im.p.title, src: im.src, survol: im.survol, x: i, y, h: im.r });
      y += im.r;
    }
  });
  return { tiles, cols, rows: bas - haut };
}

export function Moodboard({
  projects,
  people = false,
  className,
}: {
  projects: Project[];
  people?: boolean; // même bascule que sur l'index : objet seul ou avec les personnes
  className?: string;
}) {
  const { tiles, cols, rows } = useMemo(() => layout(projects), [projects]);
  const zone = useRef<HTMLDivElement>(null);
  const bloc = useRef<HTMLDivElement>(null);
  const [t, setT] = useState({ s: 1, x: 0, y: 0 });

  // Zoom autour du point (px, py) de l'écran : ce point reste sous le pointeur.
  const zoomer = (px: number, py: number, facteur: number) =>
    setT((o) => {
      const z = zone.current, b = bloc.current;
      if (!z || !b) return o;
      const s = Math.min(6, Math.max(1, o.s * facteur));
      if (s === 1) return { s: 1, x: 0, y: 0 };
      const r = z.getBoundingClientRect();
      const cx = r.left + r.width / 2, cy = r.top + r.height / 2;
      // l'agglomérat ne sort jamais de l'écran
      const mx = ((s - 1) * b.offsetWidth) / 2, my = ((s - 1) * b.offsetHeight) / 2;
      const borne = (v: number, m: number) => Math.min(m, Math.max(-m, v));
      return {
        s,
        x: borne(px - cx - (s * (px - cx - o.x)) / o.s, mx),
        y: borne(py - cy - (s * (py - cy - o.y)) / o.s, my),
      };
    });

  // molette : écouteur non passif, pour empêcher la page de défiler
  useEffect(() => {
    const z = zone.current;
    if (!z) return;
    const roue = (e: WheelEvent) => {
      e.preventDefault();
      zoomer(e.clientX, e.clientY, Math.exp(-e.deltaY * 0.0015));
    };
    z.addEventListener("wheel", roue, { passive: false });
    return () => z.removeEventListener("wheel", roue);
  }, []);

  // pincement à deux doigts
  const doigts = useRef(new Map<number, { x: number; y: number }>());
  const ecart = useRef(0);
  const bouge = (e: React.PointerEvent) => {
    const d = doigts.current;
    if (!d.has(e.pointerId)) return;
    d.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (d.size !== 2) return;
    const [a, b] = [...d.values()];
    const dist = Math.hypot(a.x - b.x, a.y - b.y);
    if (ecart.current) zoomer((a.x + b.x) / 2, (a.y + b.y) / 2, dist / ecart.current);
    ecart.current = dist;
  };
  const leve = (e: React.PointerEvent) => {
    doigts.current.delete(e.pointerId);
    ecart.current = 0;
  };

  return (
    <div
      ref={zone}
      className={cn("grid touch-none place-items-center overflow-hidden [container-type:size]", className)}
      onPointerDown={(e) => doigts.current.set(e.pointerId, { x: e.clientX, y: e.clientY })}
      onPointerMove={bouge}
      onPointerUp={leve}
      onPointerCancel={leve}
      onDoubleClick={() => setT({ s: 1, x: 0, y: 0 })}
    >
      <div
        ref={bloc}
        className="relative"
        style={{
          // tient dans sa zone, quelle que soit sa taille
          width: `min(92cqw, calc(88cqh * ${cols / rows}))`,
          aspectRatio: `${cols} / ${rows}`,
          transform: `translate(${t.x}px, ${t.y}px) scale(${t.s})`,
        }}
      >
        {tiles.map((im) => (
          <Link
            key={im.src}
            href={`/projets/${im.slug}`}
            title={im.title}
            draggable={false}
            className="group absolute block overflow-hidden"
            style={{
              left: `${((im.x + GAP) / cols) * 100}%`,
              top: `${((im.y + GAP) / rows) * 100}%`,
              width: `${((1 - 2 * GAP) / cols) * 100}%`,
              height: `${((im.h - 2 * GAP) / rows) * 100}%`,
            }}
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={im.src} alt={im.title} loading="lazy" decoding="async" draggable={false} className="block size-full object-cover" />
            {/* même survol que sur l'index : l'autre image de la paire (objet seul / avec la personne) */}
            {im.survol && (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={im.survol}
                alt=""
                loading="lazy"
                decoding="async"
                draggable={false}
                className={cn(
                  "pointer-events-none absolute inset-0 size-full object-cover transition-opacity duration-300 ease-out",
                  people
                    ? "opacity-100 group-hover:opacity-0 group-focus-visible:opacity-0"
                    : "opacity-0 group-hover:opacity-100 group-focus-visible:opacity-100"
                )}
              />
            )}
          </Link>
        ))}
      </div>
    </div>
  );
}
