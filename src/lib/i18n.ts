import en from "@/data/i18n/en.json";

// Deux langues : le français aux adresses d'origine, l'anglais sous /en/… (mêmes chemins après le préfixe).
export type Lang = "fr" | "en";

// Chemin d'une page dans une langue : loc("en", "/cv") → « /en/cv ».
export const loc = (lang: Lang, path: string) => (lang === "en" ? (path === "/" ? "/en" : `/en${path}`) : path);

// Même page dans l'autre langue (chemin sans le basePath, comme usePathname le donne).
export const autreLangue = (path: string) => {
  if (!estAnglais(path)) return loc("en", path);
  return path.replace(/^\/en/, "") || "/";
};

// Textes de l'interface : clé = le texte français, qui sert aussi de repli quand l'anglais manque.
const EN: Record<string, string> = en;
export const t = (lang: Lang, fr: string) => (lang === "en" ? EN[fr] ?? fr : fr);

// Adresse anglaise ? (chemin sans le basePath)
export const estAnglais = (path: string | null) => /^\/en(\/|$)/.test(path ?? "");
