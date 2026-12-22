import { t, type Lang } from "@/lib/i18n";

// Décor de l'accueil, derrière les cartes : nom en grand tourné à 90° sur le bord droit, ligne de
// spécifications et code-barres, esprit étiquette industrielle. Purement décoratif (aria-hidden, sans clic).

// Code 39 : 9 éléments par caractère (barre, espace, barre…), n = étroit, w = large ; 3 larges par caractère.
const CODE39: Record<string, string> = {
  "0": "nnnwwnwnn", "1": "wnnwnnnnw", "2": "nnwwnnnnw", "3": "wnwwnnnnn", "4": "nnnwwnnnw",
  "5": "wnnwwnnnn", "6": "nnwwwnnnn", "7": "nnnwnnwnw", "8": "wnnwnnwnn", "9": "nnwwnnwnn",
  A: "wnnnnwnnw", F: "nnwnwwnnn", M: "wnwnnnnwn", P: "nnwnwnnwn",
  "-": "nwnnnnwnw", "*": "nwnnwnwnn",
};

// Barres d'un code Code 39 vertical (lecture de haut en bas) : positions et épaisseurs en modules.
function code39(value: string) {
  const bars: { y: number; h: number }[] = [];
  let y = 0;
  for (const ch of `*${value}*`) {
    const p = CODE39[ch];
    if (!p) throw new Error(`Code 39 : caractère non pris en charge « ${ch} »`);
    [...p].forEach((e, i) => {
      const h = e === "w" ? 3 : 1;
      if (i % 2 === 0) bars.push({ y, h });
      y += h;
    });
    y += 1; // espace entre caractères
  }
  return { bars, length: y - 1 };
}

const REF = "AM-PF-2026";
const SPECS = "designer objet et service · dsaa design produit · ensaama paris · portfolio 2026 · réf. am-pf-2026 · lot 01/21";

export function HomeDecor({ lang = "fr" }: { lang?: Lang }) {
  const { bars, length } = code39(REF);
  return (
    <div
      aria-hidden
      data-decor
      className="pointer-events-none fixed inset-y-0 right-0 -z-10 hidden select-none items-stretch gap-3 overflow-hidden pb-20 pr-3 pt-20 text-foreground/15 sm:flex"
    >
      {/* code-barres Code 39 de la référence, lisible par un lecteur, et son texte en clair */}
      <div className="flex flex-col items-center justify-end gap-2">
        <svg viewBox={`0 0 24 ${length}`} preserveAspectRatio="none" className="h-40 w-8" fill="currentColor">
          {bars.map((b) => (
            <rect key={b.y} x="0" y={b.y} width="24" height={b.h} />
          ))}
        </svg>
        <span className="font-mono text-[10px] [writing-mode:vertical-rl]">{REF}</span>
      </div>
      {/* spécifications, en petites capitales à chasse fixe */}
      <p className="overflow-hidden whitespace-nowrap font-mono text-[11px] uppercase tracking-[0.2em] [writing-mode:vertical-rl]">{t(lang, SPECS)}</p>
      {/* nom en grand, à 90° */}
      <p className="whitespace-nowrap text-[calc((100dvh-10rem)/9.5)] font-bold leading-[0.8] tracking-[-0.05em] [writing-mode:vertical-rl]">augustin marsollier</p>
    </div>
  );
}
