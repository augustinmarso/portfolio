import Link from "next/link";
import { SiteHeader } from "@/components/site-header";
import type { Section } from "@/data/manifeste";
import { t, type Lang } from "@/lib/i18n";
import { pagePourquoi } from "@/lib/pages";

// Manifeste (pages/pourquoi.json, en anglais pages/en/pourquoi.json).
// Texte enrichi : [n] devient un appel de note, [[texte|/chemin]] un lien interne.
function Rich({ text }: { text: string }) {
  const parts = text.split(/(\[\d+\]|\[\[[^\]]+\]\])/);
  return (
    <>
      {parts.map((p, i) => {
        const note = p.match(/^\[(\d+)\]$/);
        if (note)
          return (
            <sup key={i} className="ml-0.5 text-[0.6em]">
              <a href={`#note-${note[1]}`} className="text-muted-foreground hover:text-foreground">
                {note[1]}
              </a>
            </sup>
          );
        const link = p.match(/^\[\[([^|]+)\|([^\]]+)\]\]$/);
        if (link)
          return (
            <Link key={i} href={link[2]} className="underline decoration-1 underline-offset-4">
              {link[1]}
            </Link>
          );
        return p;
      })}
    </>
  );
}

// Page volontairement nue : un seul bloc de texte, sans effet ni image ; seuls le titre et les intertitres sont gros.
export function PourquoiPage({ lang }: { lang: Lang }) {
  const { titre: TITRE, exergue: EXERGUE, sections, notes: NOTES, ouvrages: OUVRAGES } = pagePourquoi(lang);
  const SECTIONS: Section[] = sections;
  return (
    <main className="px-4 pb-24 pt-4 sm:px-6">
      <SiteHeader active="/pourquoi" />

      <article className="max-w-[62ch] pt-10 text-lg leading-relaxed sm:pt-16 sm:text-xl">
        <p className="text-muted-foreground">{t(lang, "manifeste")} · dsaa ensaama · 2026</p>
        <h1 className="mt-4 text-4xl font-bold leading-[1] tracking-tight sm:text-6xl">
          <Rich text={TITRE} />
        </h1>

        <blockquote className="mt-12">
          <p>{EXERGUE.texte}</p>
          <footer className="mt-2 text-muted-foreground">{EXERGUE.source}</footer>
        </blockquote>

        {SECTIONS.map((s) => (
          <section key={s.id} id={s.id} className="mt-16 scroll-mt-24">
            <h2 className="text-2xl font-bold tracking-tight sm:text-3xl">{s.titre}</h2>
            {s.paragraphes?.map((p, i) => (
              <p key={i} className="mt-5">
                <Rich text={p} />
              </p>
            ))}
            {s.liste?.map((it) => (
              <p key={it.nom} className="mt-5">
                <span className="font-bold">{it.nom}</span>, {it.detail.charAt(0).toLowerCase() + it.detail.slice(1)}.{it.texte && <> {it.texte}</>}
              </p>
            ))}
          </section>
        ))}

        <section id="notes" className="mt-16 scroll-mt-24">
          <h2 className="text-2xl font-bold tracking-tight sm:text-3xl">{t(lang, "notes")}</h2>
          <ol className="mt-5 grid gap-3 text-base sm:text-lg">
            {NOTES.map((n, i) => (
              <li key={n.terme} id={`note-${i + 1}`} className="scroll-mt-24">
                {i + 1}. <span className="font-bold">{n.terme}</span> : {n.texte}
              </li>
            ))}
          </ol>
        </section>

        <section id="ouvrages" className="mt-16 scroll-mt-24">
          <h2 className="text-2xl font-bold tracking-tight sm:text-3xl">{t(lang, "ouvrages")}</h2>
          <ul className="mt-5">
            {OUVRAGES.map((o) => (
              <li key={o.titre}>
                {/* auteur : le nom complet ouvre le champ « detail » */}
                {o.titre}, <span className="text-muted-foreground">{o.detail.split(",")[0]}</span>
              </li>
            ))}
          </ul>
        </section>
      </article>
    </main>
  );
}
