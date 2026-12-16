import raw from "@/data/projects.json";
import methode from "@/data/pages/processus.json";
import site from "@/data/site.json";
import plans from "@/data/plans.json";
import { texts } from "@/data/texts";
import { textsEn, type TexteEn } from "@/data/texts/en";
import type { Lang } from "@/lib/i18n";

export type ProjectImage = { src: string; sm?: string; width: number; height: number };
export type ProjectText = {
  year: string | null;
  context: string | null;
  team?: string; // projet d'équipe : les membres, affichés à part pour garder le contexte court
  ensaama?: string; // page du site de l'ENSAAMA sur ce projet (ou sa formation) : lien sur « ensaama »
  presse?: { media: string; date: string; titre: string; url: string }[]; // articles parus sur le projet
  etudes?: { auteurs: string; annee: string; sujet: string; titre: string; url: string }[]; // études scientifiques sur le matériau ou le principe
  brief?: string; // PDF du sujet (public/briefs/<slug>.pdf) ou page du concours : bouton « lire le brief »
  demo?: string; // site ou application en ligne à essayer : bouton « tester l’application »
  defile?: string; // fichier d'une image très large, montrée à la fin en bande qui défile en boucle
  memoire?: string; // slug de la page du mémoire lié au projet : bouton « lire le mémoire »
  // vue de la démo sur ordinateur : téléphone par défaut ; « pc » = écran d'ordinateur ; « fenetre » = l'app refuse
  // d'être encadrée (frame-ancestors), elle s'ouvre dans une fenêtre au format téléphone
  demoVue?: string;
  enCours?: boolean; // projet pas fini : badge « en cours » sur la carte de l'index et la page projet
  themes: string[];
  accroche?: string; // la grande phrase du projet, affichée au-dessus de tout sur sa page
  intro: string;
  captions: string[];
  legendeBoucle?: string; // légende (et crédits) sous la vidéo en boucle du produit final
  masquees?: string[]; // planches masquées sur la page projet, par nom de fichier (« 06.webp »)
  petites?: string[]; // planches en demi-largeur (processus et produit), par nom de fichier
  grandes?: string[]; // planches toujours en pleine largeur, par nom de fichier (choix fait dans l'éditeur)
  // planche qui ouvre un document à lire au clic (« 05.webp » → « /projects/…/depliant.pdf »), au lieu du zoom.
  // Clé par nom de fichier : à mettre à jour si l'atelier renumérote les planches.
  lire?: Record<string, string>;
  // projet en plusieurs jeux (kit Fables) : un dessin vectoriel par jeu dans la colonne de côté ; au clic, la page
  // descend à la planche où commence ce jeu (par nom de fichier, « 14.webp »).
  jeux?: { titre: string; image: string; planche: string }[];
  processus?: number[]; // indices des planches de l'onglet « processus » (les autres vont dans « produit »)
  // étape de la méthode (1 à 5, voir pages/processus.json) de chaque planche du processus, par nom de fichier
  // (« 06.webp ») pour survivre aux changements d'ordre ; une planche sans étape va dans « autres planches »
  etapes?: Record<string, number>;
  // textes par étape (« 1 » à « 5 » → paragraphes), écrits dans notes.md de l'atelier
  notesEtapes?: Record<string, string[]>;
  // logiciel(s) utilisé(s) pour une planche, par nom de fichier, affiché à la fin de sa légende
  logiciels?: Record<string, string>;
  // texte long sous les planches, par parties ; dans « blocs » : « ## » et « ### » intertitres,
  // « - » liste, « > » citation, « ? » question en gras, « ![légende](/projects/…) » image, sinon paragraphe
  texte?: { titre: string; blocs: string[] }[];
};
export type ProjectVideo = { src: string; poster: string; son?: boolean };
export type Project = {
  slug: string;
  title: string;
  cover: ProjectImage;
  images: ProjectImage[];
  text?: ProjectText;
  hover?: ProjectImage; // image montrée au survol dans l'index (quelqu'un qui utilise l'objet…)
  video?: ProjectVideo;
  boucle?: ProjectVideo; // vidéo 3D en boucle, en tête de l'onglet produit (publiée par l'atelier)
  plan?: string; // plan technique en traits fins, montré en fond de l'index au survol
};

// Titres d'affichage (les dossiers n'ont pas d'accents) et projets à vidéo : réglés dans site.json,
// modifiable depuis l'éditeur en ligne. Vidéo : public/videos/<slug>.mp4 + .jpg.
const TITLES: Record<string, string> = site.titles;
const VIDEOS = new Set<string>(site.videos);
// vidéos 3D en boucle : public/videos/<slug>-boucle.mp4 + .jpg, liste tenue par scripts/atelier.mjs
const BOUCLES = new Set<string>((site as { boucles?: string[] }).boucles ?? []);
// vidéos en boucle qui ont une bande son (bouton pour l'activer)
const SONS = new Set<string>((site as { sons?: string[] }).sons ?? []);
// plans techniques : public/projects/<slug>/plan.webp (sources : C:/claude/3d/_plans-portfolio)
const PLANS = new Set<string>(plans);


export const THEMES = [
  "objet",
  "service",
  "jeu",
  "mobilier",
  "numérique",
  "packaging",
  "espace public",
  "enfance",
  "nature",
  "biomimétisme",
  "rituel",
  "cuisine",
  "éducation",
  "redesign",
] as const;

// next/image n'ajoute pas le basePath aux images non optimisées : on le préfixe ici.
export const asset = (src: string) => (process.env.NEXT_PUBLIC_BASE_PATH ?? "") + src;
const withBase = (img: ProjectImage) => ({ ...img, src: asset(img.src), sm: img.sm && asset(img.sm) });

// projets masqués depuis l'éditeur en ligne : absents de l'index, des pages et du plan du site
const MASQUES = new Set<string>((site as { masques?: string[] }).masques ?? []);

export const projects: Project[] = (raw as Project[]).filter((p) => !MASQUES.has(p.slug)).map((p) => ({
  ...p,
  title: TITLES[p.slug] ?? p.title,
  cover: withBase(p.cover),
  images: p.images.map(withBase),
  text: texts[p.slug],
  hover: p.hover && withBase(p.hover),
  video: VIDEOS.has(p.slug)
    ? { src: asset(`/videos/${p.slug}.mp4`), poster: asset(`/videos/${p.slug}.jpg`) }
    : undefined,
  boucle: BOUCLES.has(p.slug)
    ? { src: asset(`/videos/${p.slug}-boucle.mp4`), poster: asset(`/videos/${p.slug}-boucle.jpg`), son: SONS.has(p.slug) }
    : undefined,
  plan: PLANS.has(p.slug) ? asset(`/projects/${p.slug}/plan.webp`) : undefined,
}));

// Version anglaise : chaque champ traduit (texts/en/<slug>.json) remplace le français, les autres retombent sur le français.
// Légendes et jeux : une par une, dans l'ordre des planches.
const enTexte = (fr: ProjectText, en: TexteEn): ProjectText => {
  const { title: _title, captions, jeux, notesEtapes, ...reste } = en; // eslint-disable-line @typescript-eslint/no-unused-vars
  return {
    ...fr,
    ...reste,
    captions: fr.captions.map((c, i) => captions?.[i] || c),
    jeux: fr.jeux?.map((j, i) => ({ ...j, titre: jeux?.[i]?.titre ?? j.titre })),
    notesEtapes: fr.notesEtapes && { ...fr.notesEtapes, ...notesEtapes },
  };
};
const projectsEn: Project[] = projects.map((p) => {
  const en = textsEn[p.slug];
  return en ? { ...p, title: en.title ?? p.title, text: p.text && enTexte(p.text, en) } : p;
});
export const projectsFor = (lang: Lang) => (lang === "en" ? projectsEn : projects);

export const getProject = (slug: string, lang: Lang = "fr") => projectsFor(lang).find((p) => p.slug === slug);

// Onglets d'un projet : « produit » (l'objet fini) et « processus » (recherche, croquis, maquettes,
// fabrication). Le classement de chaque planche se règle dans l'éditeur en ligne.
export type ProjectView = "produit" | "processus";

const fileOf = (project: Project, n: number) => project.images[n]?.src.split("/").pop() ?? "";
// planche masquée (doublon d'une autre) : le fichier reste dans le dépôt, seule la page projet l'ignore
export const hidden = (project: Project, n: number) => !!project.text?.masquees?.includes(fileOf(project, n));

export function viewIndices(project: Project, view: ProjectView): number[] {
  const proc = project.text?.processus ?? [];
  const shown = project.images
    .map((_, n) => n)
    .filter((n) => !hidden(project, n) && proc.includes(n) === (view === "processus"));
  // processus : planches rangées dans l'ordre des étapes, les planches sans étape à la fin
  return view === "processus" ? shown.sort((a, b) => (plateStep(project, a) || 99) - (plateStep(project, b) || 99)) : shown;
}

// Étapes de la méthode (page Processus) : titres dans l'ordre, numérotés à partir de 1.
export const STEPS: string[] = methode.etapes.map((e) => e.titre);

export const plateStep = (project: Project, n: number) =>
  project.text?.etapes?.[project.images[n]?.src.split("/").pop() ?? ""] ?? 0;
