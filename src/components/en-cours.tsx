import { cn } from "@/lib/utils";

// Petit badge « en cours » (projet pas fini), au style des étiquettes de la page projet. Réglé par
// `enCours: true` dans le texte du projet (src/data/texts/<slug>.json).
export function EnCours({ className }: { className?: string }) {
  return (
    <span className={cn("inline-flex items-center gap-1 border border-current font-mono uppercase tracking-[0.12em]", className)}>
      <span aria-hidden className="size-[0.5em] rounded-full bg-current motion-safe:animate-pulse" />
      en cours
    </span>
  );
}
