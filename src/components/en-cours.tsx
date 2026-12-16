import { cn } from "@/lib/utils";
import { t, type Lang } from "@/lib/i18n";

// Petit badge « en cours » (projet pas fini), au style des étiquettes de la page projet. Réglé par
// `enCours: true` dans le texte du projet (src/data/texts/<slug>.json).
export function EnCours({ className, lang = "fr" }: { className?: string; lang?: Lang }) {
  return (
    <span className={cn("inline-flex items-center border border-current font-mono uppercase tracking-[0.12em]", className)}>
      {t(lang, "en cours")}
    </span>
  );
}
