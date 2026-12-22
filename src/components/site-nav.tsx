"use client";

import Link from "next/link";
import { cn } from "@/lib/utils";
import { loc, t } from "@/lib/i18n";
import { useLang } from "@/lib/use-lang";

const LINKS = [
  { href: "/", label: "index" },
  { href: "/processus", label: "processus" },
  { href: "/pourquoi", label: "pourquoi" },
  { href: "/cv", label: "cv" },
  { href: "/contact", label: "contact" },
] as const;

// pages masquées pour l'instant (demande d'Augustin) : elles existent toujours, vider la liste les remet au menu
const MASQUEES: string[] = ["/processus", "/pourquoi"];

export type NavHref = (typeof LINKS)[number]["href"] | null;

// Navigation en minuscules, l'onglet actif en noir, les autres en gris.
export function SiteNav({ active }: { active: NavHref }) {
  const lang = useLang();
  return (
    <nav className="flex gap-x-2 text-[clamp(12px,3.6vw,15px)] sm:flex-wrap sm:gap-x-5 sm:gap-y-1 sm:text-lg font-semibold tracking-tight">
      {LINKS.filter((l) => !MASQUEES.includes(l.href)).map((l) => {
        const props = {
          "aria-current": l.href === active ? ("page" as const) : undefined,
          className: cn("transition-colors", l.href === active ? "text-foreground" : "text-muted-foreground hover:text-foreground"),
          children: t(lang, l.label),
        };
        return <Link key={l.href} href={loc(lang, l.href)} {...props} />;
      })}
    </nav>
  );
}
