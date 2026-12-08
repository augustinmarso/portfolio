import Link from "next/link";
import { cn } from "@/lib/utils";
import { LienAccueil } from "@/components/lien-accueil";

const LINKS = [
  { href: "/", label: "index" },
  { href: "/processus", label: "processus" },
  { href: "/pourquoi", label: "pourquoi" },
  { href: "/cv", label: "cv" },
  { href: "/contact", label: "contact" },
] as const;

export type NavHref = (typeof LINKS)[number]["href"] | null;

// Navigation en minuscules, l'onglet actif en noir, les autres en gris.
export function SiteNav({ active }: { active: NavHref }) {
  return (
    <nav className="flex flex-wrap gap-x-4 gap-y-1 text-lg sm:gap-x-5 font-semibold tracking-tight">
      {LINKS.map((l) => {
        const props = {
          "aria-current": l.href === active ? ("page" as const) : undefined,
          className: cn("transition-colors", l.href === active ? "text-foreground" : "text-muted-foreground hover:text-foreground"),
          children: l.label,
        };
        // « index » ramène au plateau quand c'est de là qu'on vient
        return l.href === "/" ? <LienAccueil key={l.href} {...props} /> : <Link key={l.href} href={l.href} {...props} />;
      })}
    </nav>
  );
}
