"use client";

import Link from "next/link";
import { cn } from "@/lib/utils";
import { SiteNav, type NavHref } from "@/components/site-nav";
import { LangSwitch } from "@/components/lang-switch";
import { loc, t } from "@/lib/i18n";
import { pageCv } from "@/lib/pages";
import { asset } from "@/lib/projects";
import { useLang } from "@/lib/use-lang";

// accueil, sur téléphone : le nom quitte la barre (il est en long sur le côté), les onglets restent seuls sur la ligne
function Bar({ active, milieu = false }: { active: NavHref; milieu?: boolean }) {
  const lang = useLang();
  const stage = pageCv(lang).sections[0].items[0]; // « stage recherché » : première ligne de cv.json
  const lien = "underline underline-offset-4 hover:text-foreground";
  return (
    <>
      {/* data-melange : sur l'accueil, le clic remet les ronds au hasard */}
      <Link href={loc(lang, "/")} data-melange className={cn("text-lg font-bold tracking-tight", active === "/" && "hidden sm:inline")}>
        augustin marsollier
      </Link>
      {/* accueil : case où l'accueil pose ses tags (plateau) */}
      {milieu && <div id="barre-milieu" className="hidden min-w-0 flex-1 justify-center sm:flex" />}
      <div className="flex items-baseline gap-x-3 sm:gap-x-5">
        <SiteNav active={active} />
        <LangSwitch />
      </div>
      {/* Stage recherché : dates de cv.json, CV en un clic, contact. Accueil sur ordinateur : la ligne est dans le plateau, sur deux cases au hasard. */}
      <p className={cn("basis-full text-sm lowercase text-muted-foreground", active === "/" && "sm:hidden")}>
        {stage.what} · {stage.when} ·{" "}
        <a href={asset("/CV-Augustin-Marsollier.pdf")} download className={lien}>cv (pdf)</a> ·{" "}
        <Link href={loc(lang, "/contact")} className={lien}>{t(lang, "contact")}</Link>
      </p>
    </>
  );
}

const BAR = "flex flex-wrap items-baseline justify-between gap-x-6 gap-y-1 py-3";

// Barre blanche fixée en haut : nom à gauche, menu à droite. La copie invisible garde sa place dans la page.
export function SiteHeader({ active, className }: { active: NavHref; className?: string }) {
  const lang = useLang();
  return (
    <header className={className}>
      <div aria-hidden className={cn(BAR, "invisible")}>
        <Bar active={active} />
      </div>
      <div className={cn(BAR, "fixed inset-x-0 top-0 z-50 bg-background px-4 sm:px-6")}>
        <Bar active={active} milieu={active === "/"} />
      </div>
      {/* accueil sur téléphone : le nom en long sur le côté gauche, de bas en haut (ailleurs il couvrirait le texte) */}
      {active === "/" && (
        <Link href={loc(lang, "/")} className="fixed left-1.5 top-20 z-50 rotate-180 text-lg font-bold tracking-tight [writing-mode:vertical-rl] sm:hidden">
          augustin marsollier
        </Link>
      )}
    </header>
  );
}
