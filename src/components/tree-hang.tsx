"use client";

import { useEffect, useMemo, useRef, type CSSProperties } from "react";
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

const THUMB = 0.06; // largeur d'une vignette, en fraction de la largeur de la scène

// image de survol : la paire « avec la personne », sinon la deuxième planche visible du projet
// (la première ressemble souvent à la couverture)
const survol = (p: Project) => {
  if (p.hover) return p.hover.src;
  const n = p.images.findIndex((im, k) => k > 0 && !hidden(p, k));
  return n > 0 ? (p.images[n].sm ?? p.images[n].src) : undefined;
};

export function TreeHang({ projects }: { projects: Project[] }) {
  const scroller = useRef<HTMLDivElement>(null);
  const stage = useRef<HTMLDivElement>(null);
  const video = useRef<HTMLVideoElement>(null);
  const items = useRef<(HTMLDivElement | null)[]>([]);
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
      // écran large et bas : le bas de la vidéo sort de l'écran avec les vignettes du bas. On remonte la scène
      // juste assez pour que le titre de chaque vignette (affiché dessous au survol) reste visible, sans
      // glisser celles du haut sous l'en-tête.
      const head = document.querySelector("header")?.getBoundingClientRect().bottom ?? 0;
      const btn = sc.parentElement?.querySelector<HTMLElement>("[data-bouton]")?.getBoundingClientRect();
      const y = sc.scrollTop;
      const over = items.current.map((el) => {
        const r = el?.firstElementChild?.getBoundingClientRect();
        if (!r) return { top: Infinity, d: -Infinity };
        const under = btn && r.right > btn.left && r.left < btn.right ? btn.top : sc.clientHeight;
        return { top: r.top + y, d: r.bottom + y + 34 - under }; // 34 : le titre sous la vignette, et le balancement
      });
      sc.scrollTop = Math.max(0, Math.min(Math.max(0, ...over.map((o) => o.d)), Math.min(...over.map((o) => o.top)) - head - 8));
      // écran trop bas même ainsi : le titre de ces vignettes-là passe au-dessus
      items.current.forEach((el, i) => el?.toggleAttribute("data-haut", over[i].d > sc.scrollTop));
    };
    frame();
    const ro = new ResizeObserver(frame);
    ro.observe(sc);


    return () => {
      ro.disconnect();
      if (rvfc) v.cancelVideoFrameCallback(id);
      else cancelAnimationFrame(id);
    };
  }, [shown]);

  return (
    <>
    <div
      ref={scroller}
      className="fixed inset-0 overflow-x-auto overflow-y-hidden overscroll-x-contain [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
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
        <div className="absolute inset-0">
        {shown.map((p, i) => (
          <div
            key={p.slug}
            ref={(el) => {
              items.current[i] = el;
            }}
            className="absolute left-0 top-0 origin-top-left will-change-transform hover:z-20 has-[:focus-visible]:z-20 [&[data-haut]_span]:top-auto [&[data-haut]_span]:bottom-full [&[data-haut]_span]:mb-1 [&[data-haut]_span]:mt-0"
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

      <Link
        href="/arbre/paysage"
        data-bouton
        className="fixed bottom-[max(env(safe-area-inset-bottom),1rem)] left-1/2 z-40 -translate-x-1/2 bg-white px-3 py-1.5 text-sm font-semibold text-neutral-900 shadow-[0_1px_4px_rgb(0_0_0/0.15)] hover:text-[#1d1bff]"
      >
        voir le paysage
      </Link>
    </>
  );
}
