import Link from "next/link";
import { firstVisible } from "@/lib/canvas-layout";
import { HomeDecor } from "@/components/home-decor";
import { HomeViews } from "@/components/home-views";
import { SiteHeader } from "@/components/site-header";
import { projectsFor } from "@/lib/projects";
import { loc, t, type Lang } from "@/lib/i18n";
import { aujourdhui, versVue, vueDuJour, type Accueil } from "@/lib/accueil";
import site from "@/data/site.json";
import { jsonLd, PROFIL, SITE_DESCRIPTION } from "@/lib/site";

// vue d'accueil choisie dans l'éditeur en ligne (index, cercle ou plateau)
const accueil = (site as { accueil?: Accueil }).accueil;

export function AccueilPage({ lang }: { lang: Lang }) {
  const projects = projectsFor(lang);
  // Les vignettes de l'index sont dessinées en JavaScript : on précharge dès le HTML celles
  // visibles à l'arrivée, sur ordinateur et sur téléphone. Balises <link> plutôt que preload() :
  // les indices de preload() repartent à chaque préchargement de l'accueil depuis une autre page.
  const preloads = (
    [
      [1440, 900, "(min-width: 640px)"],
      [390, 844, "(max-width: 639px)"],
    ] as const
  ).flatMap(([vw, vh, media]) => firstVisible(projects, vw, vh).map((p) => ({ href: p.cover.src, media })));

  return (
    <main className="relative h-dvh overflow-hidden" data-lenis-prevent>
      {preloads.map((l) => (
        <link key={l.href + l.media} rel="preload" as="image" href={l.href} media={l.media} fetchPriority="high" />
      ))}
      {/* Pour les moteurs de recherche et les lecteurs d'écran : l'index est sinon dessiné en JavaScript. */}
      <div className="sr-only">
        <h1>{t(lang, "Augustin Marsollier, designer objet et service, portfolio")}</h1>
        <p>{t(lang, SITE_DESCRIPTION)}</p>
        <nav aria-label={t(lang, "Projets")}>
          <ul>
            {projects.map((p) => (
              <li key={p.slug}>
                <Link href={loc(lang, `/projets/${p.slug}`)} prefetch={false}>
                  {p.title}
                </Link>
                {p.text?.year && ` (${p.text.year})`}
              </li>
            ))}
          </ul>
        </nav>
      </div>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLd(PROFIL) }} />

      <HomeDecor lang={lang} />
      <HomeViews projects={projects} initial={versVue(vueDuJour(accueil, aujourdhui()))} accueil={accueil} />

      <SiteHeader active="/" />
    </main>
  );
}
