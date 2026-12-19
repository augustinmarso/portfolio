import Link from "next/link";
import { SiteHeader } from "@/components/site-header";
import { ProcessTimeline, TimelineDot } from "@/components/process-timeline";
import { loc, t, type Lang } from "@/lib/i18n";
import { pageProcessus } from "@/lib/pages";

// Contenu dans pages/processus.json (modifiable depuis l'éditeur en ligne), en anglais dans pages/en/processus.json.
// `exemples` : une planche par ligne, « slug-du-projet indice-de-la-planche » ; `image` : même format,
// une grande planche qui prend la place de la note.
type Etape = {
  titre: string;
  sousEtapes?: string[];
  texte: string;
  outils: string;
  note?: string;
  image?: string;
  livrables?: string;
  exemples?: string[];
};
// Champs facultatifs : l'éditeur en ligne peut les retirer du JSON sans casser la construction.
type Page = { surtitre: string; titre?: string; allersRetours?: string; intro?: string; inspirations?: string; etapes: Etape[] };

// Page volontairement nue, comme « pourquoi » : un seul bloc de texte, sans image ;
// seul effet gardé, le trait de la frise qui se remplit au défilement ; chaque rond est un « j'aime » à cliquer.
export function ProcessusPage({ lang }: { lang: Lang }) {
  const page: Page = pageProcessus(lang);
  return (
    <main className="px-4 pb-24 pt-4 sm:px-6">
      <SiteHeader active="/processus" />

      <div className="max-w-[62ch] pt-10 text-lg leading-relaxed sm:pt-16 sm:text-xl">
        <p className="font-mono text-sm uppercase tracking-[0.12em] text-muted-foreground">{page.surtitre}</p>
        {/* sans titre affiché, le h1 reste pour les lecteurs d'écran */}
        {page.titre ? <h1 className="mt-4 text-4xl font-bold leading-[1] tracking-tight sm:text-6xl">{page.titre}</h1> : <h1 className="sr-only">{t(lang, "processus")}</h1>}
        {page.allersRetours && <p className="mt-5 text-muted-foreground">{page.allersRetours}</p>}
        {page.intro && <p className="mt-12">{page.intro}</p>}

        <ProcessTimeline className="mt-16 gap-16 sm:gap-16">
          {page.etapes.map((e, i) => (
            <li key={e.titre} id={`etape-${i + 1}`} className="relative min-w-0 scroll-mt-24">
              <TimelineDot label={t(lang, "aimer cette étape")} />
              <h2 className="text-2xl font-bold tracking-tight sm:text-3xl">{e.titre}</h2>
              {e.sousEtapes && <p className="mt-2 font-mono text-sm uppercase tracking-[0.12em] leading-relaxed text-muted-foreground">{e.sousEtapes.join(" · ")}</p>}
              <p className="mt-5">{e.texte}</p>
              <p className="mt-5 text-muted-foreground">{e.outils}</p>
              {e.livrables && (
                <p className="mt-5">
                  <span className="block font-mono text-sm uppercase tracking-[0.12em] text-muted-foreground">{t(lang, "jalon")} {i + 1}</span>
                  {e.livrables}
                </p>
              )}
            </li>
          ))}
        </ProcessTimeline>

        {page.inspirations && <p className="mt-16 text-muted-foreground">{page.inspirations}</p>}

        <Link href={loc(lang, "/contact")} className="mt-20 inline-block border border-current px-4 py-2 font-mono text-sm uppercase tracking-[0.12em] hover:bg-foreground hover:text-background">
          {t(lang, "me contacter")}
        </Link>
      </div>
    </main>
  );
}
