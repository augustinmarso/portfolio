"use client";

import { useEffect, useRef, useState } from "react";

// Clic sur une image du contenu : elle s'ouvre en grand par-dessus la page ; un clic ou Échap la ferme.
// Une seule écoute pour tout le site, sans toucher aux composants d'image.
// Laissées de côté : images dans un lien ou un bouton, petites images (logos), et [data-no-zoom].
const zoomable = (t: EventTarget | null): t is HTMLImageElement =>
  t instanceof HTMLImageElement &&
  !t.closest("a, button, dialog, [data-no-zoom]") &&
  t.getBoundingClientRect().width >= 160;

export function ImageZoom() {
  const dialog = useRef<HTMLDialogElement>(null);
  const [img, setImg] = useState<{ src: string; alt: string } | null>(null);

  useEffect(() => {
    const over = (e: PointerEvent) => {
      if (zoomable(e.target)) e.target.style.cursor = "zoom-in";
    };
    const click = (e: MouseEvent) => {
      if (!zoomable(e.target)) return;
      // src = la version pleine taille, même si le navigateur affiche la variante légère
      setImg({ src: e.target.src, alt: e.target.alt });
      dialog.current?.showModal();
    };
    document.addEventListener("pointerover", over);
    document.addEventListener("click", click);
    return () => {
      document.removeEventListener("pointerover", over);
      document.removeEventListener("click", click);
    };
  }, []);

  // dans l'image ouverte : un clic (ou la molette) grossit, puis on s'y promène en bougeant la souris ou en glissant le doigt ;
  // le point regardé est l'origine du grossissement (en % de l'image)
  const [z, setZ] = useState(1);
  const [o, setO] = useState({ x: 50, y: 50 });
  const doigt = useRef<{ x: number; y: number; o: { x: number; y: number } } | null>(null);
  const glisse = useRef(false);
  const vers = (e: React.PointerEvent | React.MouseEvent) => {
    const r = e.currentTarget.getBoundingClientRect();
    return { x: Math.min(100, Math.max(0, ((e.clientX - r.left) / r.width) * 100)), y: Math.min(100, Math.max(0, ((e.clientY - r.top) / r.height) * 100)) };
  };

  return (
    <dialog
      ref={dialog}
      data-lenis-prevent
      onClick={() => dialog.current?.close()}
      onClose={() => setZ(1)} // l'image reste le temps du fondu de fermeture
      className="m-0 h-dvh max-h-none w-dvw max-w-none cursor-zoom-out overflow-hidden border-0 bg-background p-4 pt-12 text-foreground backdrop:bg-transparent sm:p-8 sm:pt-14 opacity-0 scale-[0.985] transition-[opacity,scale,display,overlay] transition-discrete duration-200 ease-out open:opacity-100 open:scale-100 open:duration-300 starting:open:opacity-0 starting:open:scale-[0.985] motion-reduce:scale-100 motion-reduce:starting:open:scale-100"
    >
      <button type="button" className="absolute right-4 top-3 z-10 text-lg font-semibold tracking-tight outline-none focus-visible:underline sm:right-6">
        fermer
      </button>
      {img && (
        <div
          className={`size-full touch-none ${z > 1 ? "cursor-move" : "cursor-zoom-in"}`}
          onClick={(e) => {
            e.stopPropagation(); // un clic dans l'image ne ferme pas : il grossit ou revient
            if (glisse.current) return void (glisse.current = false);
            if (z > 1) setZ(1);
            else { setO(vers(e)); setZ(2.5); }
          }}
          onWheel={(e) => {
            setO(vers(e));
            setZ((v) => Math.min(6, Math.max(1, v * (e.deltaY < 0 ? 1.2 : 1 / 1.2))));
          }}
          onPointerDown={(e) => { if (e.pointerType !== "mouse") doigt.current = { x: e.clientX, y: e.clientY, o }; }}
          onPointerMove={(e) => {
            if (z === 1) return;
            const d = doigt.current;
            if (e.pointerType === "mouse") return setO(vers(e)); // la souris montre l'endroit à regarder
            if (!d) return;
            // au doigt : on tire l'image, elle suit le doigt
            const r = e.currentTarget.getBoundingClientRect(), k = 100 / (z - 1);
            if (Math.hypot(e.clientX - d.x, e.clientY - d.y) > 6) glisse.current = true;
            setO({ x: Math.min(100, Math.max(0, d.o.x - ((e.clientX - d.x) / r.width) * k)), y: Math.min(100, Math.max(0, d.o.y - ((e.clientY - d.y) / r.height) * k)) });
          }}
          onPointerUp={() => { doigt.current = null; }}
        >
          {/* eslint-disable-next-line @next/next/no-img-element -- export statique */}
          <img
            key={img.src} // une autre image : un élément neuf, l'ancienne ne reste pas affichée
            src={img.src}
            alt={img.alt}
            draggable={false}
            style={{ transform: `scale(${z})`, transformOrigin: `${o.x}% ${o.y}%` }}
            className="size-full select-none object-contain transition-transform duration-200 ease-out"
          />
        </div>
      )}
    </dialog>
  );
}
