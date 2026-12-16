import Link from "next/link";
import { asset, getProject } from "@/lib/projects";
import { loc, type Lang } from "@/lib/i18n";

export type Partner = { nom: string; logo: string; projet: string; ratio: number };

// Hauteur d'un logo selon sa forme (largeur/hauteur) : surface à peu près égale pour tous,
// sinon les logotypes très larges écrasent les emblèmes carrés. `scale` agrandit le tout.
export const logoHeight = (ratio: number, scale = 1) => Math.round(Math.min(44, Math.sqrt(3000 / ratio)) * scale);

// Tous de la couleur du texte (#433f78, filtre #logo-bleu de la mise en page), pleins même pour les logos clairs.
export function PartnerLogo({ p, scale }: { p: Partner; scale?: number }) {
  return (
    // eslint-disable-next-line @next/next/no-img-element -- petits logos fixes, aussi imprimés
    <img
      src={asset(p.logo)}
      alt={p.nom}
      title={p.nom}
      style={{ height: logoHeight(p.ratio, scale) }}
      className="w-auto object-contain [filter:url(#logo-bleu)]"
    />
  );
}

// Bande du CV : chaque logo mène au projet fait avec ce partenaire.
export function PartnerLogos({ partners, lang = "fr" }: { partners: Partner[]; lang?: Lang }) {
  return (
    <ul className="flex flex-wrap items-center gap-x-10 gap-y-6 print:gap-x-6 print:gap-y-3">
      {partners.map((p) => (
        <li key={p.nom}>
          {/* projet masqué dans site.json : pas de page, donc logo sans lien */}
          {getProject(p.projet) ? (
            <Link href={loc(lang, `/projets/${p.projet}/`)} className="block transition-opacity hover:opacity-70">
              <PartnerLogo p={p} />
            </Link>
          ) : (
            <PartnerLogo p={p} />
          )}
        </li>
      ))}
    </ul>
  );
}
