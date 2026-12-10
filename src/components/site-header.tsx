import Link from "next/link";
import { cn } from "@/lib/utils";
import { SiteNav, type NavHref } from "@/components/site-nav";
import { ThemeToggle } from "@/components/theme-toggle";

// accueil, sur téléphone : le nom quitte la barre (il est en long sur le côté), les onglets restent seuls sur la ligne
function Bar({ active, milieu = false }: { active: NavHref; milieu?: boolean }) {
  return (
    <>
      {/* data-melange : sur l'accueil, le clic remet les ronds au hasard */}
      <Link href="/" data-melange className={cn("text-lg font-bold tracking-tight", active === "/" && "hidden sm:inline")}>
        augustin marsollier
      </Link>
      {/* accueil : case où l'accueil pose ses tags (plateau) */}
      {milieu && <div id="barre-milieu" className="hidden min-w-0 flex-1 justify-center sm:flex" />}
      <div className="flex items-baseline gap-x-3 sm:gap-x-5">
        <SiteNav active={active} />
        <ThemeToggle />
      </div>
    </>
  );
}

const BAR = "flex flex-wrap items-baseline justify-between gap-x-6 gap-y-1 py-3";

// Barre blanche fixée en haut : nom à gauche, menu à droite. La copie invisible garde sa place dans la page.
export function SiteHeader({ active, className }: { active: NavHref; className?: string }) {
  return (
    <header className={className}>
      <div aria-hidden className={cn(BAR, "invisible")}>
        <Bar active={active} />
      </div>
      {/* accueil, sur ordinateur : pas de bande blanche, les ronds passent dessous ; un halo couleur du fond garde le menu lisible */}
      <div className={cn(BAR, "fixed inset-x-0 top-0 z-50 bg-background px-4 sm:px-6", active === "/" && "sm:bg-transparent sm:[text-shadow:0_0_4px_var(--background),0_0_10px_var(--background)]")}>
        <Bar active={active} milieu={active === "/"} />
      </div>
      {/* accueil sur téléphone : le nom en long sur le côté gauche, de bas en haut (ailleurs il couvrirait le texte) */}
      {active === "/" && (
        <Link href="/" className="fixed left-1.5 top-14 z-50 rotate-180 text-lg font-bold tracking-tight [writing-mode:vertical-rl] sm:hidden">
          augustin marsollier
        </Link>
      )}
    </header>
  );
}
