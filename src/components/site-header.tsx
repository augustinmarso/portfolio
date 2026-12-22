"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { cn } from "@/lib/utils";
import { SiteNav, type NavHref } from "@/components/site-nav";
import { LangSwitch } from "@/components/lang-switch";
import { loc, t } from "@/lib/i18n";
import { pageCv } from "@/lib/pages";
import { useLang } from "@/lib/use-lang";

// accueil, sur téléphone : le nom quitte la barre (il est en long sur le côté), les onglets restent seuls sur la ligne
function Bar({ active, milieu = false, retour = false }: { active: NavHref; milieu?: boolean; retour?: boolean }) {
  const lang = useLang();
  const router = useRouter();
  const stage = pageCv(lang).sections[0].items[0]; // « stage recherché » : première ligne de cv.json
  return (
    <>
      <div className={cn("flex items-baseline gap-x-2", active === "/" && "hidden sm:flex")}>
        {retour && (
          <Link
            href={loc(lang, "/")}
            aria-label={t(lang, "revenir à l'index des projets")}
            className="-m-2 self-center p-2 text-muted-foreground hover:text-foreground"
            onClick={async (e) => {
              if (e.ctrlKey || e.metaKey || e.shiftKey || e.altKey) return; // nouvel onglet : le navigateur s'en charge
              e.preventDefault();
              const fleche = e.currentTarget.firstElementChild!;
              if (fleche.getAnimations().length) return; // second clic pendant le tour
              // la flèche fait un tour sur elle-même, puis l'index s'ouvre
              if (!window.matchMedia("(prefers-reduced-motion: reduce)").matches)
                await fleche.animate({ rotate: ["0deg", "-360deg"] }, { duration: 450, easing: "ease-in-out", fill: "forwards" }).finished;
              // venu de l'index : le retour du navigateur le rend tel qu'il était (ronds, défilement)
              const nav = (window as { navigation?: { entries(): { url: string | null }[]; currentEntry: { index: number } } }).navigation;
              const avant = nav?.entries()[nav.currentEntry.index - 1]?.url;
              if (avant && new URL(avant).pathname.replace(/\/$/, "") === ((process.env.NEXT_PUBLIC_BASE_PATH ?? "") + loc(lang, "/")).replace(/\/$/, "")) window.history.back();
              else router.push(loc(lang, "/"));
            }}
          >
            <ArrowLeft aria-hidden className="size-5" />
          </Link>
        )}
        {/* data-melange : sur l'accueil, le clic remet les ronds au hasard */}
        <Link href={loc(lang, "/")} data-melange className="text-lg font-bold tracking-tight">
          augustin marsollier
        </Link>
      </div>
      {/* accueil : case où l'accueil pose ses tags (plateau) */}
      {milieu && <div id="barre-milieu" className="hidden min-w-0 flex-1 justify-center sm:flex" />}
      <div className="flex items-baseline gap-x-3 sm:gap-x-5 lg:order-last">
        <SiteNav active={active} />
        <LangSwitch />
      </div>
      {/* Stage recherché : dates de cv.json. Accueil sur ordinateur : la ligne est dans le plateau, sur deux cases au hasard. */}
      {/* à gauche du menu, sur la même ligne ; écran étroit : pas la place, elle passe dessous */}
      <p className={cn("basis-full text-sm lowercase text-muted-foreground lg:ml-auto lg:basis-auto", active === "/" && "sm:hidden")}>
        {stage.what} · {stage.when}
      </p>
    </>
  );
}

const BAR = "flex flex-wrap items-baseline justify-between gap-x-6 gap-y-1 py-3";

// Barre blanche fixée en haut : nom à gauche, menu à droite. La copie invisible garde sa place dans la page.
export function SiteHeader({ active, className, retour }: { active: NavHref; className?: string; retour?: boolean }) {
  const lang = useLang();
  return (
    <header className={className}>
      <div aria-hidden className={cn(BAR, "invisible")}>
        <Bar active={active} retour={retour} />
      </div>
      <div className={cn(BAR, "fixed inset-x-0 top-0 z-50 bg-background px-4 sm:px-6")}>
        <Bar active={active} milieu={active === "/"} retour={retour} />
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
