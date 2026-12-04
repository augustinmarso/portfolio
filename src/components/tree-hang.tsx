"use client";

import { useEffect, useMemo, useRef, useState, type CSSProperties } from "react";
import { COLORS, Grain, Landscape } from "@/components/landscape";
import Link from "next/link";
import { asset, hidden, type Project } from "@/lib/projects";
import track from "@/data/arbre.json";

// Les vignettes des projets pendues aux branches d'un arbre filmé (Pexels n° 6962517, boucle aller-retour).
// Chaque accroche suit un point de la vidéo : trajectoire pré-calculée image par image (OpenCV,
// scripts/arbre-suivi.py → src/data/arbre.json), lue à chaque image affichée (requestVideoFrameCallback).
// La vignette pend à la branche par le milieu de son bord haut et s'y balance comme un pendule, poussée
// par le mouvement de la branche.

const { fps, frames: N, w: VW, h: VH } = track;
const RATIO = VW / VH;
const SKY = "#e1e2d9"; // couleur du ciel de la vidéo : rien ne clignote avant la première image

// Trajectoires décodées : x, y en fraction de la vidéo, accélérations en fraction par s²
type Anchor = { x: Float32Array; y: Float32Array; ax: Float32Array };
const ANCHORS: Anchor[] = track.anchors.map((a) => {
  const x = new Float32Array(N), y = new Float32Array(N), ax = new Float32Array(N);
  for (let i = 0; i < N; i++) {
    x[i] = (a[0] + a[2 + 2 * i]) / 10000;
    y[i] = (a[1] + a[3 + 2 * i]) / 10000;
  }
  // accélération horizontale lissée sur 5 images (la boucle est fermée : indices circulaires)
  const at = (i: number) => x[(i + N) % N];
  for (let i = 0; i < N; i++) {
    let s = 0;
    for (let k = -2; k <= 2; k++) s += at(i + k + 1) - 2 * at(i + k) + at(i + k - 1);
    ax[i] = (s / 5) * fps * fps;
  }
  return { x, y, ax };
});

const THUMB = 0.06;

// image de survol : la paire « avec la personne », sinon la deuxième planche visible du projet
// (la première ressemble souvent à la couverture)
const survol = (p: Project) => {
  if (p.hover) return p.hover.src;
  const n = p.images.findIndex((im, k) => k > 0 && !hidden(p, k));
  return n > 0 ? (p.images[n].sm ?? p.images[n].src) : undefined;
}; // largeur d'une vignette, en fraction de la largeur de la scène

// vignette de survol : en bas à droite du pointeur, ramenée dans l'écran
const peekAt = (x: number, y: number) =>
  `translate(${Math.min(x + 18, (typeof window === "undefined" ? 0 : innerWidth) - 240)}px, ${y + 18}px)`;

export function TreeHang({ projects }: { projects: Project[] }) {
  const scroller = useRef<HTMLDivElement>(null);
  const stage = useRef<HTMLDivElement>(null);
  const video = useRef<HTMLVideoElement>(null);
  const items = useRef<(HTMLDivElement | null)[]>([]);
  const pins = useRef<HTMLDivElement>(null);
  const land = useRef<HTMLDivElement>(null);
  const names = useRef<HTMLDivElement>(null);
  // dézoom : 0 = l'arbre filmé plein écran, 1 = le paysage dessiné où il n'est plus qu'un arbre parmi les champs
  const [vue, setVue] = useState<"arbre" | "paysage">("arbre");
  const go = useRef<(to: 0 | 1) => void>(() => {});
  // survol des noms dans le paysage : la vignette du projet sous le pointeur
  const [peek, setPeek] = useState<{ p: Project; x: number; y: number } | null>(null);
  const peekImg = useRef<HTMLImageElement>(null);
  // projets rangés par catégorie (leur premier thème), la plus fournie d'abord
  const groups = useMemo(() => {
    const m = new Map<string, Project[]>();
    for (const p of projects) {
      const c = p.text?.themes?.[0] ?? "autres";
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
  const shown = useMemo(() => projects.slice(0, ANCHORS.length), [projects]); // shortcut: plus de projets que d'accroches → les derniers n'apparaissent pas ; relancer track.py avec plus d'accroches

  useEffect(() => {
    const v = video.current, st = stage.current, sc = scroller.current;
    if (!v || !st || !sc) return;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    // pendules : angle et vitesse angulaire de chaque vignette
    const th = new Float32Array(shown.length), om = new Float32Array(shown.length);
    let last = -1;

    const place = (f: number, dt: number) => {
      const W = st.clientWidth, H = st.clientHeight;
      const g = 1100 * (H / 900); // pesanteur en px/s² : une vignette de ~100 px oscille en ~1,3 s
      shown.forEach((_, i) => {
        const el = items.current[i];
        if (!el) return;
        const a = ANCHORS[i];
        if (dt > 0) {
          const L = 0.5 * THUMB * W; // de l'accroche au milieu de la vignette (à peu près)
          const acc = a.ax[f] * W; // poussée réelle de la branche, sans amplification : les vignettes bougent à peine
          for (let s = 0, h = dt / 4; s < 4; s++) {
            // amortissement fort : pas de va-et-vient qui dure
            om[i] += (-(g / L) * Math.sin(th[i]) - (acc / L) * Math.cos(th[i]) - 2.2 * om[i]) * h;
            th[i] += om[i] * h;
          }
        }
        // th : écart de la vignette vers la droite ; rotate() tourne dans le sens horaire, d'où le signe
        el.style.transform = `translate3d(${a.x[f] * W}px, ${a.y[f] * H}px, 0) rotate(${-th[i]}rad)`;
      });
    };

    const frameOf = (t: number) => ((Math.round(t * fps) % N) + N) % N;
    const step = (t: number) => {
      const f = frameOf(t);
      // pas de temps : images écoulées depuis la dernière (la boucle repart à 0)
      const d = last < 0 ? 0 : (f - last + N) % N;
      place(f, Math.min(d, 6) / fps);
      last = f;
    };

    let id = 0;
    const rvfc = "requestVideoFrameCallback" in HTMLVideoElement.prototype;
    const onFrame = (_: number, m: VideoFrameCallbackMetadata) => {
      step(m.mediaTime);
      id = v.requestVideoFrameCallback(onFrame);
    };
    const onRaf = () => {
      step(v.currentTime);
      id = requestAnimationFrame(onRaf);
    };
    place(0, 0);
    if (!reduce) {
      if (rvfc) id = v.requestVideoFrameCallback(onFrame);
      else id = requestAnimationFrame(onRaf);
      v.play().catch(() => {});
    }

    // scène plus large que l'écran (téléphone, écran 16:10) : on cadre sur les vignettes, on glisse pour le reste
    const frame = () => {
      const W = st.clientWidth;
      const xs = shown.map((_, i) => ANCHORS[i].x[0] * W);
      const mid = (Math.min(...xs) + Math.max(...xs)) / 2;
      sc.scrollLeft = Math.max(0, Math.min(W - sc.clientWidth, mid - sc.clientWidth / 2));
      place(last < 0 ? 0 : last, 0);
    };
    frame();
    const ro = new ResizeObserver(frame);
    ro.observe(sc);

    // --- dézoom ---
    // Caméra : écran = f + (monde − f) × Z, avec monde = le paysage à sa taille finale. Au départ, la couronne
    // de l'arbre dessiné remplit l'écran et la vidéo la recouvre exactement ; Z descend jusqu'à 1.
    const L = land.current!, nm = names.current!, pn = pins.current!;
    // l'en-tête passe en blanc sur le ciel bleu (règle CSS de la page /arbre), seulement quand le ciel est là
    const main = document.querySelector("main");
    let z = 0, anim = 0;
    let cam = { cx: 0, cy: 0, k0: 1 };
    const measure = () => {
      const prev = L.style.transform;
      L.style.transform = "none";
      const r = L.querySelector("[data-couronne]")!.getBoundingClientRect();
      L.style.transform = prev;
      cam = { cx: r.left + r.width / 2, cy: r.top + r.height / 2, k0: Math.min(r.width / innerWidth, r.height / innerHeight) };
    };
    const smooth = (a: number, b: number, x: number) => {
      const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
      return t * t * (3 - 2 * t);
    };
    const apply = (e: number) => {
      const { cx, cy, k0 } = cam, vw = innerWidth, vh = innerHeight;
      const Z0 = 1 / k0, Z = Math.exp(Math.log(Z0) * (1 - e));
      const fx = (vw / 2 - cx * Z0) / (1 - Z0), fy = (vh / 2 - cy * Z0) / (1 - Z0);
      L.style.transform = `translate(${fx * (1 - Z)}px, ${fy * (1 - Z)}px) scale(${Z})`;
      const tx = fx + (cx - (vw / 2) * k0 - fx) * Z, ty = fy + (cy - (vh / 2) * k0 - fy) * Z;
      sc.style.transform = e === 0 ? "" : `translate(${tx}px, ${ty}px) scale(${k0 * Z})`;
      sc.style.opacity = String(1 - smooth(0.6, 0.95, e));
      // les bords de la vidéo se fondent dans le paysage pendant qu'on recule
      const m = e === 0 ? "" : `radial-gradient(farthest-corner, #000 ${100 - 60 * smooth(0, 0.5, e)}%, transparent 100%)`;
      sc.style.maskImage = m;
      sc.style.webkitMaskImage = m;
      sc.style.visibility = e === 1 ? "hidden" : "";
      pn.style.opacity = String(1 - smooth(0, 0.3, e));
      nm.style.opacity = String(smooth(0.75, 1, e));
    };
    const ease = (p: number) => (p < 0.5 ? 4 * p * p * p : 1 - (-2 * p + 2) ** 3 / 2);
    go.current = (to) => {
      if (anim || z === to) return;
      measure();
      const from = z, t0 = performance.now(), dur = reduce ? 1 : 1900;
      if (to === 0 && !reduce) v.play().catch(() => {});
      setVue(to ? "paysage" : "arbre");
      if (to === 0) main?.setAttribute("data-vue", "arbre");
      window.history.replaceState(null, "", to ? "?vue=paysage" : window.location.pathname);
      const tick = (now: number) => {
        const p = Math.min(1, (now - t0) / dur);
        z = from + (to - from) * ease(p);
        apply(z);
        if (p < 1) anim = requestAnimationFrame(tick);
        else {
          anim = 0;
          if (to === 1) {
            v.pause(); // plus rien à suivre : on laisse le processeur tranquille
            main?.setAttribute("data-vue", "paysage");
          }
        }
      };
      anim = requestAnimationFrame(tick);
    };
    measure();
    if (new URLSearchParams(window.location.search).get("vue") === "paysage") {
      z = 1;
      v.pause();
      setVue("paysage"); // eslint-disable-line react-hooks/set-state-in-effect
      main?.setAttribute("data-vue", "paysage");
    }
    apply(z);
    const onResize = () => {
      measure();
      apply(z);
    };
    window.addEventListener("resize", onResize);
    // molette vers le bas : on recule ; vers le haut : on revient dans l'arbre
    let acc = 0;
    const onWheel = (e: WheelEvent) => {
      if (Math.abs(e.deltaY) < Math.abs(e.deltaX)) return;
      acc = Math.sign(e.deltaY) === Math.sign(acc) ? acc + e.deltaY : e.deltaY;
      if (acc > 60) go.current(1);
      else if (acc < -60) go.current(0);
    };
    window.addEventListener("wheel", onWheel, { passive: true });

    return () => {
      ro.disconnect();
      window.removeEventListener("resize", onResize);
      window.removeEventListener("wheel", onWheel);
      cancelAnimationFrame(anim);
      if (rvfc) v.cancelVideoFrameCallback(id);
      else cancelAnimationFrame(id);
    };
  }, [shown]);

  const paysage = vue === "paysage";
  return (
    <>
      {/* le paysage, derrière la vidéo ; un clic sur l'arbre y replonge */}
      <div
        ref={land}
        className="fixed inset-0 origin-top-left will-change-transform"
        style={{ background: COLORS.sky }}
        onClick={(e) => {
          const r = land.current?.querySelector("[data-couronne]")?.getBoundingClientRect();
          if (paysage && r && e.clientX > r.left && e.clientX < r.right && e.clientY > r.top && e.clientY < r.bottom + 60) go.current(0);
        }}
      >
        {/* écran en hauteur (téléphone) : le paysage reste en bas, le ciel monte pour laisser la place aux noms */}
        <Landscape className="absolute inset-x-0 bottom-0 h-[min(100%,115vw)] w-full" />
        <Grain className="pointer-events-none absolute inset-0 size-full mix-blend-multiply" />
      </div>
    <div
      ref={scroller}
      className="fixed inset-0 origin-top-left overflow-x-auto overflow-y-hidden overscroll-x-contain [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
      style={{ background: SKY }}
      data-lenis-prevent
    >
      <div
        ref={stage}
        className="relative"
        // couvre l'écran comme la vidéo (object-fit: cover), en gardant les proportions des trajectoires
        style={{ "--sw": `max(100vw, ${RATIO} * 100dvh)`, "--sh": `max(100dvh, 100vw / ${RATIO})`, width: "var(--sw)", height: "var(--sh)" } as CSSProperties}
      >
        <video
          ref={video}
          className="absolute inset-0 size-full object-cover"
          src={asset("/arbre/arbre.mp4")}
          poster={asset("/arbre/arbre.webp")}
          muted
          loop
          playsInline
          preload="auto"
          aria-hidden
        />
        <div ref={pins} className="absolute inset-0">
        {shown.map((p, i) => (
          <div
            key={p.slug}
            ref={(el) => {
              items.current[i] = el;
            }}
            className="absolute left-0 top-0 origin-top-left will-change-transform hover:z-20 has-[:focus-visible]:z-20"
          >
            {/* la vignette pend sous l'accroche, centrée */}
            <Link
              href={`/projets/${p.slug}`}
              title={p.title}
              draggable={false}
              className="group absolute block -translate-x-1/2 outline-offset-2 focus-visible:outline-2 focus-visible:outline-[#e0709a]"
              style={{ top: 0, width: `calc(${THUMB} * var(--sw))` }}
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={p.cover.src}
                alt={p.title}
                width={p.cover.width}
                height={p.cover.height}
                decoding="async"
                draggable={false}
                className="block h-auto w-full shadow-[0_2px_6px_rgb(0_0_0/0.18)] transition-[outline-color] duration-200 group-hover:outline-2 group-hover:outline-[#e0709a]"
              />
              {/* même survol que sur l'index : l'autre image de la paire (la personne avec l'objet) ;
                  sans paire, une autre planche du projet. Sur écran tactile, elle passe toute seule. */}
              {survol(p) && (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={survol(p)}
                  alt=""
                  loading="lazy"
                  decoding="async"
                  draggable={false}
                  className="people-blink pointer-events-none absolute inset-x-0 top-0 aspect-[var(--r)] w-full object-cover opacity-0 transition-opacity duration-300 ease-out group-hover:opacity-100 group-focus-visible:opacity-100"
                  style={{ "--r": `${p.cover.width} / ${p.cover.height}`, animationDuration: `${9 + ((i * 37) % 8)}s`, animationDelay: `${-((i * 53) % 16)}s` } as CSSProperties}
                />
              )}
              <span className="pointer-events-none absolute left-1/2 top-full mt-1 -translate-x-1/2 whitespace-nowrap bg-background px-1.5 py-0.5 text-xs font-semibold opacity-0 transition-opacity duration-200 group-hover:opacity-100 group-focus-visible:opacity-100">
                {p.title}
              </span>
            </Link>
          </div>
        ))}
        </div>
      </div>
    </div>

      {/* les noms des projets, par catégorie, dans le ciel du paysage */}
      <div
        ref={names}
        className={`pointer-events-none fixed inset-x-0 top-0 px-4 pt-[7.5rem] text-white opacity-0 sm:px-10 sm:pt-28 ${paysage ? "[&_a]:pointer-events-auto" : ""}`}
        aria-hidden={!paysage}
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
                        tabIndex={paysage ? 0 : -1}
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
      {paysage && peek && (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          ref={peekImg}
          src={peek.p.cover.src}
          alt=""
          className="pointer-events-none fixed left-0 top-0 z-30 w-44 shadow-[0_2px_10px_rgb(0_0_0/0.25)] sm:w-56"
          style={{ transform: peekAt(peek.x, peek.y) }}
        />
      )}

      <button
        type="button"
        onClick={() => go.current(paysage ? 0 : 1)}
        className="fixed bottom-[max(env(safe-area-inset-bottom),1rem)] left-1/2 z-40 -translate-x-1/2 bg-white px-3 py-1.5 text-sm font-semibold text-neutral-900 shadow-[0_1px_4px_rgb(0_0_0/0.15)] hover:text-[#1d1bff]"
      >
        {paysage ? "revenir dans l'arbre" : "dézoomer"}
      </button>
    </>
  );
}
