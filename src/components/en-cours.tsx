import { cn } from "@/lib/utils";

// Petit badge « en cours » (projet pas fini), au style des étiquettes de la page projet. Réglé par
// `enCours: true` dans le texte du projet (src/data/texts/<slug>.json).
export function EnCours({ className }: { className?: string }) {
  return (
    <span className={cn("inline-flex items-center border border-current font-mono uppercase tracking-[0.12em]", className)}>
      en cours
    </span>
  );
}
