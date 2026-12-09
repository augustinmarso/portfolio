import type { Metadata } from "next";
import { absolute } from "@/lib/site";
import { AppLogos } from "@/components/app-logos";
import { PartnerLogos } from "@/components/partner-logos";
import { Download } from "lucide-react";
import { SiteHeader } from "@/components/site-header";
import { asset } from "@/lib/projects";
import { SOCIALS } from "@/lib/socials";
import cv from "@/data/pages/cv.json";
import contact from "@/data/pages/contact.json";

export const metadata: Metadata = {
  title: "CV",
  description: "CV d'Augustin Marsollier : DSAA Design Produit et DN MADE Objet/Service à l'ENSAAMA, stages, engagements et compétences (Rhino, Blender, prototypage).",
  alternates: { canonical: absolute("/cv/") },
  openGraph: { url: absolute("/cv/"), title: "CV · Augustin Marsollier" },
};

// Contenu repris du CV 2026, mis à jour (DSAA 2026–2027). Pas d'adresse postale publiée.
// Sections dans pages/cv.json, coordonnées dans pages/contact.json (modifiables depuis l'éditeur en ligne).
// href : site officiel de l'école ou de la structure (lien sur le nom, en ligne et dans le PDF).
const SECTIONS: { title: string; items: { when: string; what: string; detail?: string; href?: string; logos?: boolean; logo?: string }[] }[] = cv.sections;

function Ext({ href, children }: { href: string; children: React.ReactNode }) {
  return (
    <a href={href} target="_blank" rel="noreferrer" className="underline decoration-1 underline-offset-4 hover:text-foreground">
      {children}
    </a>
  );
}

export default function CvPage() {
  return (
    <main className="cv-print px-4 pb-16 pt-4 sm:px-6">
      <SiteHeader active="/cv" className="print:hidden" />

      <div className="grid gap-x-10 gap-y-16 pt-10 text-lg font-semibold leading-snug tracking-tight sm:text-xl lg:grid-cols-[minmax(0,1fr)_minmax(0,2fr)] print:grid-cols-1 print:gap-y-4 print:pt-0 print:text-[9.5pt]">
        {/* Imprimé : en-tête photo + nom + coordonnées, puis deux colonnes ; vrai texte, lisible par les logiciels de tri des candidatures. */}
        <div className="grid content-start gap-8 print:grid-cols-[30mm_1fr] print:gap-x-6 print:gap-y-1.5">
          {/* eslint-disable-next-line @next/next/no-img-element -- portrait fixe (photo LinkedIn), aussi imprimé */}
          <img
            src={asset("/cv-portrait.webp")}
            alt="Augustin Marsollier"
            width={480}
            height={480}
            className="w-36 rounded-sm object-cover sm:w-44 print:col-start-1 print:row-span-4 print:row-start-1 print:size-[30mm]"
          />
          <p className="hidden font-bold leading-none tracking-[-0.05em] print:col-start-2 print:block print:text-[24pt]">augustin marsollier</p>
          <p className="print:col-start-2">
            {contact.identite.map((l, n) => (
              <span key={n} className={n === 0 ? "block print:hidden" : "block"}>
                {l}
              </span>
            ))}
          </p>
          <p className="font-normal text-muted-foreground print:col-start-2">{cv.profil}</p>
          <p className="font-normal print:col-start-2 print:flex print:flex-wrap print:gap-x-5">
            {/* Tout est cliquable, aussi dans le PDF imprimé. */}
            <a href={`mailto:${contact.email}`} className="block hover:underline">{contact.email}</a>
            <a href={`tel:${contact.telephone.international}`} className="block hover:underline">{contact.telephone.affichage}</a>
            <a href="https://augustinmarso.github.io/portfolio/" target="_blank" rel="noreferrer" className="block hover:underline">augustinmarso.github.io/portfolio</a>
            {SOCIALS.map((s) => (
              <span key={s.label} className="block">
                <a href={s.href} target="_blank" rel="noreferrer" className="hover:underline">
                  {s.label} : {s.href.replace(/^https:\/\/(www\.)?/, "").replace(/\/$/, "")}
                </a>
              </span>
            ))}
          </p>
          <div>
            {/* Le même PDF que celui joint aux candidatures, fait depuis ce cv.json (cours/stage-2027/cv/faire_cv.py). */}
            <a
              href={asset("/CV-Augustin-Marsollier.pdf")}
              download
              className="inline-flex items-center gap-2 text-lg font-semibold underline-offset-4 hover:underline print:hidden"
            >
              <Download className="size-4" />
              télécharger le cv (pdf)
            </a>
          </div>
        </div>

        {/* Imprimé : colonne étroite (stage recherché, compétences) et colonne large (formation, expériences). */}
        <div className="grid gap-14 print:grid-flow-dense print:grid-cols-[56mm_1fr] print:gap-x-8 print:gap-y-4 print:border-t print:border-black/25 print:pt-4">
          {SECTIONS.map((s) => {
            const side = s.title === "stage recherché" || s.title === "compétences";
            return (
            <section key={s.title} className={side ? "print:col-start-1" : "print:col-start-2"}>
              <h2 className="text-2xl sm:text-3xl print:font-mono print:text-[8pt] print:font-normal print:uppercase print:text-black/60">{s.title}</h2>
              <dl className="mt-6 grid gap-4 print:mt-1.5 print:gap-1">
                {s.items.map((it) => (
                  <div key={it.what} className={`grid gap-1 sm:grid-cols-[11rem_1fr] sm:gap-6 ${side ? "print:grid-cols-1 print:gap-0" : "print:grid-cols-[27mm_1fr] print:gap-3"}`}>
                    <dt className="text-muted-foreground print:tabular-nums">{it.when}</dt>
                    <dd>
                      {/* Lien sur l'école (détail) en formation, sur la structure (titre) ailleurs. */}
                      {it.href && s.title !== "formation" ? <Ext href={it.href}>{it.what}</Ext> : it.what}
                      {it.logos && <AppLogos className="ml-2" />}
                      {it.detail && (
                        <span className="mt-1 block font-normal text-muted-foreground print:mt-0">
                          {it.href && s.title === "formation" ? <Ext href={it.href}>{it.detail}</Ext> : it.detail}
                        </span>
                      )}
                      {/* eslint-disable-next-line @next/next/no-img-element -- petit logo fixe, aussi imprimé */}
                      {it.logo && <img src={asset(it.logo)} alt="ENSAAMA" className="mt-3 h-5 w-auto dark:invert print:hidden" />}
                    </dd>
                  </div>
                ))}
              </dl>
            </section>
            );
          })}
          {/* Logos des marques : à l'écran seulement, pas sur le CV imprimé. */}
          <section className="print:hidden">
            <h2 className="text-2xl sm:text-3xl print:text-[15pt]">partenariats et concours</h2>
            {(["partenariat", "concours"] as const).map((type) => (
              <div key={type} className="mt-6 grid gap-1 sm:grid-cols-[11rem_1fr] sm:gap-6 print:mt-2 print:grid-cols-[7.5rem_1fr] print:gap-4">
                <h3 className="text-muted-foreground">{type === "partenariat" ? "partenariats" : "concours"}</h3>
                <PartnerLogos partners={cv.partenaires.filter((p) => p.type === type)} />
              </div>
            ))}
          </section>
        </div>
      </div>
    </main>
  );
}
