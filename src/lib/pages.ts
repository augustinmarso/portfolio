// Contenu des pages (pages/*.json, modifiables depuis l'éditeur en ligne) dans une langue.
// L'anglais (pages/en/*.json) remplace le français clé par clé ; une clé absente retombe sur le français.
import processusFr from "@/data/pages/processus.json";
import processusEn from "@/data/pages/en/processus.json";
import pourquoiFr from "@/data/pages/pourquoi.json";
import pourquoiEn from "@/data/pages/en/pourquoi.json";
import cvFr from "@/data/pages/cv.json";
import cvEn from "@/data/pages/en/cv.json";
import contactFr from "@/data/pages/contact.json";
import contactEn from "@/data/pages/en/contact.json";
import type { Lang } from "@/lib/i18n";

const choix = <T extends object>(fr: T, en: Partial<T>) => (lang: Lang): T => (lang === "en" ? { ...fr, ...en } : fr);

export const pageProcessus = choix(processusFr, processusEn);
export const pagePourquoi = choix(pourquoiFr, pourquoiEn);
export const pageCv = choix(cvFr, cvEn);
export const pageContact = choix(contactFr, contactEn);
