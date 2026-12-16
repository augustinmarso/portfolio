"use client";

import { t } from "@/lib/i18n";
import { useLang } from "@/lib/use-lang";

import { useRef, useState, type ReactNode } from "react";
import { X } from "lucide-react";
import { cn } from "@/lib/utils";

// Lien vers l'app en ligne d'un projet. Sur ordinateur : l'app s'ouvre par-dessus la page dans un cadre
// de téléphone (ou d'écran d'ordinateur, vue « pc »), iframe chargée au clic seulement ; vue « fenetre » :
// l'app interdit d'être encadrée (frame-ancestors), elle s'ouvre dans une fenêtre au format téléphone.
// Sur téléphone : le lien s'ouvre tel quel.
export function AppTelephone({ src, title, vue, className, children }: {
  src: string;
  title: string;
  vue?: string;
  className?: string;
  children: ReactNode;
}) {
  const lang = useLang();
  const dialog = useRef<HTMLDialogElement>(null);
  const [open, setOpen] = useState(false);
  const close = () => dialog.current?.close();
  const pc = vue === "pc";

  return (
    <>
      <a
        href={src}
        target="_blank"
        rel="noreferrer"
        onClick={(e) => {
          if (!matchMedia("(min-width: 768px)").matches) return;
          e.preventDefault();
          if (vue === "fenetre") {
            const h = Math.max(560, Math.min(844, screen.availHeight - 40)); // availHeight vaut 0 dans certains navigateurs intégrés
            window.open(src, "_blank", `popup,width=${Math.round((h * 390) / 844)},height=${h}`);
            return;
          }
          setOpen(true);
          dialog.current?.showModal();
        }}
        className={className}
      >
        {children}
      </a>
      <dialog
        ref={dialog}
        onClose={() => setOpen(false)}
        onClick={(e) => e.target === e.currentTarget && close()} // clic sur le fond : fermer
        aria-label={`${title}, application`}
        className="m-auto overflow-visible bg-transparent p-0 backdrop:bg-black/60"
      >
        {open && (
          <div
            className={cn(
              "overflow-hidden border-neutral-900 bg-neutral-900 shadow-2xl",
              pc
                ? "aspect-[16/10] w-[min(1440px,calc(100vw-160px),calc((100dvh-64px)*1.6))] rounded-xl border-[8px] border-t-[24px]"
                : "aspect-[390/844] h-[min(844px,calc(100dvh-64px))] rounded-[48px] border-[10px]"
            )}
          >
            <iframe
              src={src}
              title={`${title}, application`}
              className={cn("size-full bg-white", pc ? "rounded-sm" : "rounded-[38px]")}
            />
          </div>
        )}
        <button
          type="button"
          onClick={close}
          aria-label={t(lang, "Fermer")}
          className="absolute -right-14 top-0 grid size-10 place-items-center rounded-full bg-background text-foreground"
        >
          <X className="size-5" />
        </button>
      </dialog>
    </>
  );
}
