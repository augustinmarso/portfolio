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

  return (
    <dialog
      ref={dialog}
      data-lenis-prevent
      onClick={() => dialog.current?.close()}
      onClose={() => setImg(null)}
      className="m-0 h-dvh max-h-none w-dvw max-w-none cursor-zoom-out border-0 bg-background p-4 pt-12 text-foreground backdrop:bg-transparent sm:p-8 sm:pt-14"
    >
      <button type="button" className="absolute right-4 top-3 text-lg font-semibold tracking-tight outline-none focus-visible:underline sm:right-6">
        fermer
      </button>
      {img && (
        // eslint-disable-next-line @next/next/no-img-element -- export statique
        <img src={img.src} alt={img.alt} className="size-full object-contain" />
      )}
    </dialog>
  );
}
