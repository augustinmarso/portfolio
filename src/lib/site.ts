import natures from "@/data/seo-natures.json";
// Informations du site pour le référencement (titres, partages, sitemap, données structurées).
export const SITE_URL = "https://augustinmarsollier.fr";
export const SITE_NAME = "Augustin Marsollier";
export const SITE_DESCRIPTION =
  "Portfolio d'Augustin Marsollier, designer objet et service, étudiant en DSAA Design Produit à l'ENSAAMA (Paris) : objets, jeux, mobilier, services et prototypes.";

// Adresse absolue d'une page du site (chemin sans le préfixe éventuel du basePath).
export const absolute = (path = "/") => `${SITE_URL}${path === "/" ? "/" : path}`;

// Image de partage (1200 × 630, JPG) d'un projet ou du site.
export const ogImage = (slug = "site") => `${SITE_URL}/og/${slug}.jpg`;

// Texte court pour une balise description (≈ 155 caractères, coupé au mot).
export const excerpt = (text: string, max = 155) => {
  if (text.length <= max) return text;
  const cut = text.slice(0, max);
  return `${cut.slice(0, cut.lastIndexOf(" "))}…`;
};

// Titre d'un projet pour l'onglet et les résultats de recherche : son nom, puis ce que c'est en quelques mots
// (seo-natures.json ; un projet absent de ce fichier garde son nom seul). Jamais affiché dans la page.
export const titreProjet = (slug: string, title: string, lang: "fr" | "en" = "fr") => {
  const nature = (natures as Record<string, { fr: string; en: string }>)[slug]?.[lang];
  return nature ? `${title}, ${nature}` : title;
};
// Description d'un projet pour les moteurs : la grande phrase (elle dit ce qu'est l'objet), puis le début du texte.
export const descriptionProjet = (accroche: string | undefined, intro: string | undefined, sinon: string) =>
  excerpt([accroche, intro].filter(Boolean).join(" ") || sinon);

// Sérialise des données structurées sans permettre de fermer la balise <script>.
export const jsonLd = (data: object) => JSON.stringify(data).replace(/</g, "\\u003c");

export const PERSON_ID = `${SITE_URL}/#augustin-marsollier`;
export const PERSON = {
  "@context": "https://schema.org",
  "@type": "Person",
  "@id": PERSON_ID,
  name: "Augustin Marsollier",
  givenName: "Augustin",
  familyName: "Marsollier",
  jobTitle: "Designer objet et service",
  description: "Designer objet et service, étudiant en DSAA Design Produit à l'ENSAAMA (Paris), après un DN MADE Objet / Service.",
  url: SITE_URL,
  image: `${SITE_URL}/cv-portrait.jpg`,
  email: "mailto:marsollier.augustin@gmail.com",
  affiliation: { "@type": "CollegeOrUniversity", name: "ENSAAMA", url: "https://www.ensaama.net" },
  alumniOf: [
    { "@type": "CollegeOrUniversity", name: "ENSAAMA", url: "https://www.ensaama.net" },
    { "@type": "EducationalOrganization", name: "ESAAT, Roubaix" },
  ],
  knowsAbout: ["Design produit", "Design d'objet", "Design de service", "Jeux en bois", "Mobilier", "Prototypage", "Rendu 3D", "Blender", "Rhino"],
  address: { "@type": "PostalAddress", addressLocality: "Paris", addressCountry: "FR" },
  sameAs: ["https://www.instagram.com/augustin_marsollier/", "https://www.behance.net/augustimarsoll1", "https://www.linkedin.com/in/augustin-marsollier-05b406275/"],
};

// Page d'accueil = page de profil (type reconnu par Google pour les recherches sur un nom) + le site.
export const PROFIL = {
  "@context": "https://schema.org",
  "@graph": [
    { "@type": "ProfilePage", "@id": `${SITE_URL}/#profil`, url: `${SITE_URL}/`, name: "Portfolio Augustin Marsollier", inLanguage: "fr", mainEntity: { "@id": PERSON_ID }, isPartOf: { "@id": `${SITE_URL}/#site` } },
    { "@type": "WebSite", "@id": `${SITE_URL}/#site`, url: `${SITE_URL}/`, name: "Augustin Marsollier", inLanguage: ["fr", "en"], publisher: { "@id": PERSON_ID } },
    (({ "@context": _, ...p }) => p)(PERSON),
  ],
};
