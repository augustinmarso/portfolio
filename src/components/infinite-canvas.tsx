"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import gsap from "gsap";
import { useGSAP } from "@gsap/react";
import { FadeImg } from "@/components/fade-img";
import { cn } from "@/lib/utils";
import { LABEL, layoutTile, startOffset } from "@/lib/canvas-layout";
import type { Project } from "@/lib/projects";

// false : objet seul au repos (personne au survol) ; true : personnes au repos (objet seul au survol).
export type PeopleMode = boolean;

// Rythme de clignotement propre à chaque carte (déterministe, pour un rendu serveur identique).
function blinkTiming(slug: string, tx: number, ty: number): React.CSSProperties {
  let h = tx * 7919 + ty * 104729;
  for (const c of slug) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  const dur = 9 + (h % 70) / 10; // 9 à 16 s
  const delay = -((h >>> 7) % 1600) / 100; // départ décalé, jusqu'à 16 s
  return { animationDuration: `${dur}s`, animationDelay: `${delay}s` };
}

gsap.registerPlugin(useGSAP);

// null avant le montage : la taille d'écran n'existe que dans le navigateur, et rendre d'abord
// pour 1440 px puis tout reconstruire à la vraie taille coûtait cher au chargement.
function useViewport() {
  const [size, setSize] = useState<{ w: number; h: number } | null>(null);
  useEffect(() => {
    const update = () => setSize({ w: window.innerWidth, h: window.innerHeight });
    update();
    window.addEventListener("resize", update);
    return () => window.removeEventListener("resize", update);
  }, []);
  return size;
}

const wrap = (v: number, m: number) => ((v % m) + m) % m;

type ShowPlan = (slug: string | null) => void;

// Plan technique du projet survolé, en traits fins derrière les cartes. État à part : survoler
// ne redessine pas les centaines de cartes. Chaque plan n'est chargé qu'au premier survol.
function PlanFond({ projects, showRef }: { projects: Project[]; showRef: React.RefObject<ShowPlan | null> }) {
  const [current, setCurrent] = useState<string | null>(null);
  const [seen, setSeen] = useState<string[]>([]);
  useEffect(() => {
    showRef.current = (slug) => {
      setCurrent(slug);
      if (slug) setSeen((v) => (v.includes(slug) ? v : [...v, slug]));
    };
    return () => {
      showRef.current = null;
    };
  }, [showRef]);
  return (
    <div aria-hidden className="pointer-events-none absolute inset-0">
      {projects
        .filter((p) => p.plan && seen.includes(p.slug))
        .map((p) => (
          // eslint-disable-next-line @next/next/no-img-element -- trait sur fond transparent, déjà au bon format
          <img
            key={p.slug}
            src={p.plan}
            alt=""
            decoding="async"
            draggable={false}
            className={cn(
              "absolute inset-0 m-auto max-h-[82%] max-w-[90%] transition-opacity duration-700 ease-out",
              current === p.slug ? "opacity-[0.38]" : "opacity-0"
            )}
          />
        ))}
    </div>
  );
}

export function InfiniteCanvas({ projects, people = false }: { projects: Project[]; people?: PeopleMode }) {
  const router = useRouter();
  const viewport = useViewport();
  const rootRef = useRef<HTMLDivElement>(null);
  const zoomRef = useRef<HTMLDivElement>(null);
  const planeRef = useRef<HTMLDivElement>(null);
  const target = useRef({ x: 0, y: 0 });
  const current = useRef({ x: 0, y: 0 });
  const drag = useRef({ active: false, moved: 0, lastX: 0, lastY: 0, vx: 0, vy: 0 });
  const leaving = useRef(false);

  const ready = viewport !== null;
  const vw = viewport?.w ?? 1440;
  const vh = viewport?.h ?? 900;
  const { placed, tileW, tileH, gap } = useMemo(() => layoutTile(projects, vw), [projects, vw]);
  // Juste assez de copies de la tuile pour couvrir l'écran (plan décalé de -1 tuile, marge de 5 %
  // pour le léger zoom arrière pendant le glisser) : chaque copie en plus coûte des centaines d'images.
  const copiesX = Math.ceil((vw * 1.05) / tileW) + 1;
  const copiesY = Math.ceil((vh * 1.05) / tileH) + 1;

  // Next garde la page d'accueil en cache (<Activity>) : à chaque retour, le contexte
  // GSAP est rejoué : on efface d'abord ce qu'a laissé l'animation de sortie.
  useGSAP(
    () => {
      if (!ready) return;
      // Le ticker ne bouge le plan qu'en mouvement : on le place nous-mêmes, avant de choisir
      // les cartes à animer.
      target.current = startOffset(vw, tileW, gap);
      current.current = { ...target.current };
      gsap.set(planeRef.current, { x: wrap(target.current.x, tileW) - tileW, y: wrap(target.current.y, tileH) - tileH });
      leaving.current = false;
      gsap.set(".canvas-card", { clearProps: "opacity,transform" });
      const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      const ease = reduce ? 1 : 0.055;
      const tick = () => {
        const c = current.current;
        const dx = target.current.x - c.x;
        const dy = target.current.y - c.y;
        if (Math.abs(dx) < 0.05 && Math.abs(dy) < 0.05) return; // immobile : rien à recalculer
        c.x += dx * ease;
        c.y += dy * ease;
        gsap.set(planeRef.current, {
          x: wrap(c.x, tileW) - tileW,
          y: wrap(c.y, tileH) - tileH,
        });
      };
      gsap.ticker.add(tick);

      // Entrée animée pour les seules cartes à l'écran : les autres copies n'ont pas à être calculées.
      const visible = gsap.utils.toArray<HTMLElement>(".canvas-card").filter((el) => {
        const r = el.getBoundingClientRect();
        return r.bottom > 0 && r.top < vh && r.right > 0 && r.left < vw;
      });
      if (!reduce && visible.length) {
        gsap.from(visible, {
          opacity: 0,
          scale: 0.6,
          duration: 1.1,
          ease: "expo.out",
          stagger: { amount: 0.9, from: "center", grid: "auto" },
          clearProps: "opacity,transform", // une fois arrivées, les cartes redeviennent de simples éléments (moins de couches)
        });
      }
      return () => gsap.ticker.remove(tick);
    },
    { scope: rootRef, dependencies: [ready, vw, vh, tileW, tileH, gap], revertOnUpdate: true }
  );

  const onPointerDown = (e: React.PointerEvent) => {
    drag.current = { active: true, moved: 0, lastX: e.clientX, lastY: e.clientY, vx: 0, vy: 0 };
    gsap.to(zoomRef.current, { scale: 0.96, duration: 0.4, ease: "power3.out" });
  };
  const onPointerMove = (e: React.PointerEvent) => {
    const d = drag.current;
    if (!d.active) return;
    const dx = e.clientX - d.lastX;
    const dy = e.clientY - d.lastY;
    d.moved += Math.abs(dx) + Math.abs(dy);
    if (d.moved > 6) rootRef.current?.setPointerCapture(e.pointerId);
    d.vx = dx;
    d.vy = dy;
    d.lastX = e.clientX;
    d.lastY = e.clientY;
    target.current.x += dx;
    target.current.y += dy;
  };
  const endDrag = () => {
    const d = drag.current;
    if (!d.active) return;
    d.active = false;
    target.current.x += d.vx * 12; // inertie
    target.current.y += d.vy * 12;
    gsap.to(zoomRef.current, { scale: 1, duration: 0.6, ease: "power3.out" });
  };

  useEffect(() => {
    const el = rootRef.current;
    if (!el) return;
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      target.current.x -= e.deltaX;
      target.current.y -= e.deltaY;
    };
    const onKey = (e: KeyboardEvent) => {
      const step = 160;
      const moves: Record<string, [number, number]> = {
        ArrowLeft: [step, 0],
        ArrowRight: [-step, 0],
        ArrowUp: [0, step],
        ArrowDown: [0, -step],
      };
      const m = moves[e.key];
      if (!m) return;
      target.current.x += m[0];
      target.current.y += m[1];
    };
    el.addEventListener("wheel", onWheel, { passive: false });
    window.addEventListener("keydown", onKey);
    return () => {
      el.removeEventListener("wheel", onWheel);
      window.removeEventListener("keydown", onKey);
    };
  }, []);

  // Préchargement de la page d'un projet au survol de sa carte, une fois par projet.
  const prefetched = useRef(new Set<string>());
  const showPlan = useRef<ShowPlan | null>(null);
  const planSlug = useRef<string | null>(null);
  const withPlan = useMemo(() => new Set(projects.filter((p) => p.plan).map((p) => p.slug)), [projects]);
  const onPointerOver = (e: React.PointerEvent) => {
    const slug = (e.target as HTMLElement).closest<HTMLAnchorElement>("a[data-slug]")?.dataset.slug;
    // hors d'une carte (ou carte sans plan, ou écran tactile) : le plan s'efface
    const plan = slug && withPlan.has(slug) && e.pointerType === "mouse" ? slug : null;
    if (plan !== planSlug.current) {
      planSlug.current = plan;
      showPlan.current?.(plan);
    }
    if (!slug || prefetched.current.has(slug)) return;
    prefetched.current.add(slug);
    router.prefetch(`/projets/${slug}`);
  };

  // Délégation : un seul handler pour toutes les cartes (et pas de clic après un glisser).
  // En phase de capture : il passe avant le <Link>, qui sinon navigue tout de suite.
  const onClick = (e: React.MouseEvent) => {
    const card = (e.target as HTMLElement).closest<HTMLAnchorElement>("a[data-slug]");
    if (!card || e.metaKey || e.ctrlKey) return;
    e.preventDefault();
    if (drag.current.moved > 6 || leaving.current) return;
    leaving.current = true;
    const slug = card.dataset.slug;
    const others = rootRef.current?.querySelectorAll(".canvas-card") ?? [];
    gsap
      .timeline({ onComplete: () => router.push(`/projets/${slug}`) })
      .to([...others].filter((c) => c !== card), { opacity: 0, scale: 0.9, duration: 0.45, ease: "power2.in" }, 0)
      .to(card, { scale: 1.08, duration: 0.5, ease: "power3.inOut" }, 0);
  };

  return (
    <div
      ref={rootRef}
      className="fixed inset-0 cursor-grab touch-none select-none overflow-hidden active:cursor-grabbing"
      onClickCapture={onClick}
      onPointerOver={onPointerOver}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={endDrag}
      onPointerCancel={endDrag}
      onPointerLeave={() => {
        endDrag();
        // sortie du canvas (barre du bas, fenêtre) : plus de carte sous la souris
        planSlug.current = null;
        showPlan.current?.(null);
      }}
    >
      <PlanFond projects={projects} showRef={showPlan} />
      <div ref={zoomRef} className="absolute inset-0 origin-center will-change-transform">
      <div ref={planeRef} className="absolute left-0 top-0 will-change-transform">
        {ready && Array.from({ length: copiesY }).flatMap((_, ty) =>
          Array.from({ length: copiesX }).map((_, tx) => (
            <div
              key={`${tx}-${ty}`}
              className="pointer-events-none absolute"
              style={{ left: tx * tileW, top: ty * tileH, width: tileW, height: tileH }}
              aria-hidden={tx !== 1 || ty !== 1 ? true : undefined}
            >
              {placed.map((p) => (
                <Link
                  key={p.project.slug}
                  href={`/projets/${p.project.slug}`}
                  data-slug={p.project.slug}
                  data-year={p.project.text?.year ?? undefined}
                  prefetch={false} // une centaine de cartes à l'écran : préchargées au survol (onPointerOver)
                  tabIndex={tx === 1 && ty === 1 ? 0 : -1}
                  draggable={false}
                  className="canvas-card group pointer-events-auto absolute block outline-none"
                  style={{ left: p.x, top: p.y, width: p.w, height: p.h }}
                >
                  <div className="relative overflow-hidden transition-[opacity,filter] duration-700 ease-out" style={{ height: p.h - LABEL }}>
                    <FadeImg src={p.project.cover.src} alt={p.project.title} fill className="pointer-events-none object-cover" />
                    {/* Image de survol, au même cadrage : seule la personne apparaît (fondu court, sans zoom) */}
                    {p.project.hover && (
                      // eslint-disable-next-line @next/next/no-img-element -- image de survol, déjà au bon format
                      <img
                        src={p.project.hover.src}
                        alt=""
                        loading="lazy"
                        decoding="async"
                        draggable={false}
                        className={cn(
                          "pointer-events-none absolute inset-0 size-full object-cover transition-opacity duration-300 ease-out",
                          // le survol montre toujours l'autre image, quel que soit le mode
                          people
                            ? "opacity-100 group-hover:opacity-0 group-focus-visible:opacity-0"
                            : // objet seul : la personne apparaît au survol, et doucement au hasard sur écran tactile
                              "people-blink opacity-0 group-hover:opacity-100 group-focus-visible:opacity-100"
                        )}
                        style={people ? undefined : blinkTiming(p.project.slug, tx, ty)}
                      />
                    )}
                  </div>
                  <div className="pt-1.5 text-[12px] font-semibold leading-none transition-[opacity,filter] duration-700 ease-out">
                    <span className="block truncate text-foreground/80 transition-colors group-hover:text-foreground">
                      {p.project.title}
                    </span>
                  </div>
                </Link>
              ))}
            </div>
          ))
        )}
      </div>
      </div>
    </div>
  );
}
