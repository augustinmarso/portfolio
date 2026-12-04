"use client";

import { useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { COLORS, Grain, Landscape } from "@/components/landscape";
import type { Project } from "@/lib/projects";

// Le paysage dessiné, avec les noms des projets rangés par catégorie dans le ciel.
// Un clic sur l'arbre ramène à la page de l'arbre filmé.

// vignette de survol : en bas à droite du pointeur, ramenée dans l'écran
const peekAt = (x: number, y: number) =>
  `translate(${Math.min(x + 18, (typeof window === "undefined" ? 0 : innerWidth) - 240)}px, ${y + 18}px)`;

const HORS = ["mobilier", "packaging"];

export function ArbrePaysage({ projects }: { projects: Project[] }) {
  const router = useRouter();
  const land = useRef<HTMLDivElement>(null);
  // survol des noms : la vignette du projet sous le pointeur
  const [peek, setPeek] = useState<{ p: Project; x: number; y: number } | null>(null);
  const peekImg = useRef<HTMLImageElement>(null);
  // projets rangés par catégorie (leur premier thème), la plus fournie d'abord ; mobilier et packaging ne sont
  // pas des catégories : ces projets vont dans une autre catégorie qu'ils portent, sinon dans « objet »
  const groups = useMemo(() => {
    const cats = new Set(projects.map((p) => p.text?.themes?.[0] ?? "objet").filter((c) => !HORS.includes(c)));
    const m = new Map<string, Project[]>();
    for (const p of projects) {
      const c = p.text?.themes?.find((t) => cats.has(t)) ?? "objet";
      m.set(c, [...(m.get(c) ?? []), p]);
    }
    return [...m].sort((a, b) => b[1].length - a[1].length);
  }, [projects]);
  // en 4 colonnes au plus, équilibrées : chaque catégorie va dans la colonne la plus courte
  const cols = useMemo(() => {
    const c: (typeof groups)[] = [[], [], [], []];
    const h = [0, 0, 0, 0];
    for (const g of groups) {
      const k = h.indexOf(Math.min(...h));
      c[k].push(g);
      h[k] += g[1].length + 2;
    }
    return c.filter((x) => x.length);
  }, [groups]);

  return (
    <>
      <div
        ref={land}
        className="fixed inset-0"
        style={{ background: COLORS.sky }}
        onClick={(e) => {
          const r = land.current?.querySelector("[data-couronne]")?.getBoundingClientRect();
          if (r && e.clientX > r.left && e.clientX < r.right && e.clientY > r.top && e.clientY < r.bottom + 60) router.push("/arbre");
        }}
      >
        {/* écran en hauteur (téléphone) : le paysage reste en bas, le ciel monte pour laisser la place aux noms */}
        <Landscape className="absolute inset-x-0 bottom-0 h-[min(100%,115vw)] w-full" />
        <Grain className="pointer-events-none absolute inset-0 size-full mix-blend-multiply" />
      </div>

      {/* les noms des projets, par catégorie, dans le ciel */}
      <div
        className="pointer-events-none fixed inset-x-0 top-0 px-4 pt-[7.5rem] text-white sm:px-10 sm:pt-28 [&_a]:pointer-events-auto"
        onPointerMove={(e) => {
          if (peekImg.current) peekImg.current.style.transform = peekAt(e.clientX, e.clientY);
        }}
      >
        <div className="flex flex-col gap-6 sm:flex-row sm:gap-12">
          <p className="hidden max-w-64 text-sm font-semibold leading-snug sm:block sm:text-base">
            Les projets, rangés par catégorie. Cliquer sur un nom pour l&apos;ouvrir, sur l&apos;arbre pour y revenir.
          </p>
          <div className="grid grid-cols-2 gap-x-5 gap-y-4 sm:flex sm:gap-x-10">
            {cols.map((col, k) => (
              <div key={k} className="space-y-3 sm:space-y-5">
                {col.map(([cat, ps]) => (
                  <section key={cat}>
                    <h2 className="mb-1 text-sm font-bold sm:mb-1.5 sm:text-base">{cat}</h2>
                    <ul className="text-[12px] leading-[1.3] sm:space-y-0.5 sm:whitespace-nowrap sm:text-sm sm:leading-snug">
                      {ps.map((p) => (
                        <li key={p.slug}>
                          <Link
                            href={`/projets/${p.slug}`}
                            className="decoration-[#e0709a] decoration-2 underline-offset-4 hover:underline focus-visible:underline"
                            onPointerEnter={(e) => setPeek({ p, x: e.clientX, y: e.clientY })}
                            onPointerLeave={() => setPeek(null)}
                            onFocus={(e) => {
                              const r = e.currentTarget.getBoundingClientRect();
                              setPeek({ p, x: r.right, y: r.top });
                            }}
                            onBlur={() => setPeek(null)}
                          >
                            {p.title}
                          </Link>
                        </li>
                      ))}
                    </ul>
                  </section>
                ))}
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* survol d'un nom : la vignette du projet suit le pointeur, comme une carte qu'on tient */}
      {peek && (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          ref={peekImg}
          src={peek.p.cover.src}
          alt=""
          className="pointer-events-none fixed left-0 top-0 z-30 w-44 shadow-[0_2px_10px_rgb(0_0_0/0.25)] sm:w-56"
          style={{ transform: peekAt(peek.x, peek.y) }}
        />
      )}

      <Link
        href="/arbre"
        className="fixed bottom-[max(env(safe-area-inset-bottom),1rem)] left-1/2 z-40 -translate-x-1/2 bg-white px-3 py-1.5 text-sm font-semibold text-neutral-900 shadow-[0_1px_4px_rgb(0_0_0/0.15)] hover:text-[#1d1bff]"
      >
        revenir dans l&apos;arbre
      </Link>
    </>
  );
}
