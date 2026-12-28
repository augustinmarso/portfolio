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

// sur téléphone, tout est un peu plus petit, pour que le menu tienne derrière le nom, sur la même ligne (demande d'Augustin)
function Bar({ active, milieu = false, retour = false }: { active: NavHref; milieu?: boolean; retour?: boolean }) {
  const lang = useLang();
  const router = useRouter();
  const stage = pageCv(lang).sections[0].items[0]; // « stage recherché » : première ligne de cv.json
  return (
    <>
      <div className="flex items-baseline gap-x-1.5 sm:gap-x-2">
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
            <ArrowLeft aria-hidden className="size-4 sm:size-5" />
          </Link>
        )}
        {/* data-melange : sur l'accueil, le clic remet les ronds au hasard */}
        <Link href={loc(lang, "/")} data-melange className="text-[clamp(12px,3.85vw,16px)] font-bold tracking-tight sm:text-lg">
          augustin marsollier
        </Link>
      </div>
      {/* accueil : case où l'accueil pose ses tags (plateau) */}
      {milieu && <div id="barre-milieu" className="hidden min-w-0 flex-1 justify-center sm:flex" />}
      <div className="flex items-baseline gap-x-2 sm:gap-x-5 lg:order-last">
        <SiteNav active={active} />
        <LangSwitch />
      </div>
      {/* Stage recherché : dates de cv.json. Accueil : la ligne est au-dessus du grand carré (dinosaure.tsx), ou dans le plateau sur deux cases au hasard. */}
      {/* à gauche du menu, sur la même ligne ; écran étroit : pas la place, elle passe dessous ; pas sur les pages projet (demande d'Augustin) */}
      {!retour && active !== "/" && (
        <p className="basis-full text-sm lowercase text-muted-foreground lg:ml-auto lg:basis-auto">
          {stage.what} · {stage.when}
        </p>
      )}
    </>
  );
}

const BAR = "flex flex-wrap items-baseline justify-between gap-x-2 gap-y-1 py-3 sm:gap-x-6";

// Barre blanche fixée en haut : nom à gauche, menu à droite. La copie invisible garde sa place dans la page.
export function SiteHeader({ active, className, retour }: { active: NavHref; className?: string; retour?: boolean }) {
  return (
    <header className={className}>
      <div aria-hidden className={cn(BAR, "invisible")}>
        <Bar active={active} retour={retour} />
      </div>
      {/* data-menu : l'accueil la fait sortir de l'écran quand on descend (dinosaure.tsx) */}
      <div data-menu className={cn(BAR, "fixed inset-x-0 top-0 z-50 bg-background px-4 transition-[translate] duration-200 motion-reduce:transition-none sm:px-6")}>
        <Bar active={active} milieu={active === "/"} retour={retour} />
      </div>
    </header>
  );
}
