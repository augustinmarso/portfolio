// Traductions anglaises des textes des projets (même slug que texts/<slug>.json).
// Champs traduits seulement ; tout champ absent, ou un projet absent de cette liste, retombe sur le français.
import type { ProjectText } from "@/lib/projects";
import abracadabra from "./abracadabra.json";
import banc_tapis_petite_voiture from "./banc-tapis-petite-voiture.json";
import cafetiere_au_beurre from "./cafetiere-au-beurre.json";
import collection_d_objets_liturgiques from "./collection-d-objets-liturgiques.json";
import compagnons_du_devoir from "./compagnons-du-devoir.json";
import cylinder_chair from "./cylinder-chair.json";
import de_passager_a_equipier from "./de-passager-a-equipier.json";
import echappee from "./echappee.json";
import ephemeride from "./ephemeride.json";
import fish_eye from "./fish-eye.json";
import gorillachoc from "./gorillachoc.json";
import kai from "./kai.json";
import kit_fables_de_la_fontaine from "./kit-fables-de-la-fontaine.json";
import la_societe_de_jeux from "./la-societe-de-jeux.json";
import le_choix_de_malo from "./le-choix-de-malo.json";
import le_jeu_de_la_grenouille from "./le-jeu-de-la-grenouille.json";
import les_mauvais_lundis from "./les-mauvais-lundis.json";
import ludilove from "./ludilove.json";
import montre_aiguilles_en_chaine from "./montre-aiguilles-en-chaine.json";
import open_mind from "./open-mind.json";
import parc_parent_enfant from "./parc-parent-enfant.json";
import pied_a_terre from "./pied-a-terre.json";
import points_de_vue from "./points-de-vue.json";
import porte_cle_jeton_de_caddie from "./porte-cle-jeton-de-caddie.json";
import quatre_pieds_par_terre from "./quatre-pieds-par-terre.json";
import ratp from "./ratp.json";
import robinet_chronometre from "./robinet-chronometre.json";
import recolteur_pomme_de_pin from "./recolteur-pomme-de-pin.json";

export type TexteEn = Partial<Pick<ProjectText, "context" | "team" | "accroche" | "intro" | "captions" | "legendeBoucle" | "notesEtapes" | "texte">> & {
  title?: string;
  jeux?: { titre: string }[];
};

export const textsEn: Record<string, TexteEn> = {
  "abracadabra": abracadabra,
  "banc-tapis-petite-voiture": banc_tapis_petite_voiture,
  "cafetiere-au-beurre": cafetiere_au_beurre,
  "collection-d-objets-liturgiques": collection_d_objets_liturgiques,
  "compagnons-du-devoir": compagnons_du_devoir,
  "cylinder-chair": cylinder_chair,
  "de-passager-a-equipier": de_passager_a_equipier,
  "echappee": echappee,
  "ephemeride": ephemeride,
  "fish-eye": fish_eye,
  "gorillachoc": gorillachoc,
  "kai": kai,
  "kit-fables-de-la-fontaine": kit_fables_de_la_fontaine,
  "la-societe-de-jeux": la_societe_de_jeux,
  "le-choix-de-malo": le_choix_de_malo,
  "le-jeu-de-la-grenouille": le_jeu_de_la_grenouille,
  "les-mauvais-lundis": les_mauvais_lundis,
  "ludilove": ludilove,
  "montre-aiguilles-en-chaine": montre_aiguilles_en_chaine,
  "open-mind": open_mind,
  "parc-parent-enfant": parc_parent_enfant,
  "pied-a-terre": pied_a_terre,
  "points-de-vue": points_de_vue,
  "porte-cle-jeton-de-caddie": porte_cle_jeton_de_caddie,
  "quatre-pieds-par-terre": quatre_pieds_par_terre,
  "ratp": ratp,
  "robinet-chronometre": robinet_chronometre,
  "recolteur-pomme-de-pin": recolteur_pomme_de_pin,
};
