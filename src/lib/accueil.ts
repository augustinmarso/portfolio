// Vue d'accueil choisie dans l'éditeur en ligne (site.json → accueil) : une vue par défaut,
// et des périodes (dates incluses, au format AAAA-MM-JJ) où une autre vue la remplace. Sans réglage : le plateau.
export type VueAccueil = "index" | "cercle" | "plateau" | "dinosaure";
export type Accueil = { vue?: VueAccueil; periodes?: { vue: VueAccueil; du?: string; au?: string }[] };

export function vueDuJour(a: Accueil | undefined, jour: string): VueAccueil {
  const p = a?.periodes?.find((x) => (!x.du || x.du <= jour) && (!x.au || jour <= x.au));
  return p?.vue ?? a?.vue ?? "plateau";
}

// date du jour dans le fuseau du visiteur, AAAA-MM-JJ
export const aujourdhui = () => new Date().toLocaleDateString("sv-SE");

// vue d'accueil → vue de l'index (« index » = le canvas infini)
export const versVue = (v: VueAccueil) => (v === "index" ? "canvas" : v);
