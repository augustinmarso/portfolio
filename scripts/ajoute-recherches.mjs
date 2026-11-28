// Ajoute des variantes de recherche de formes (captures Blender en gris) à l'onglet processus, étape 3 « jouer ».
// Usage : node scripts/ajoute-recherches.mjs   (ne rajoute pas une image déjà présente)
import fs from "node:fs";
import path from "node:path";
import sharp from "sharp";

const SRC = "C:/claude/3d";
const AJOUTS = {
  "cylinder-chair": ["cylinder-chair", { B: "Demi-tube : coque en tôle roulée, galette et pied central", C: "Biseau : cylindre tranché en biais puis évidé en coque" }],
  "cafetiere-au-beurre": ["cafetiere-au-beurre", { A: "Sablier : réservoir conique sur une cage ouverte" }],
  "fish-eye": ["fish-eye-v2", { D: "Goutte : deux verres en goutte qui remontent vers les tempes" }],
  "le-jeu-de-la-grenouille": ["jeu-grenouille-feutre", { C: "Roseaux : version au sol, coupelles perchées à hauteurs variées", D: "Cerceaux : un galet au mur et des anneaux à traverser" }],
  "collection-d-objets-liturgiques": ["ostensoir-onde", { A: "Spirale : un seul fil enroulé, de l’hostie vers l’extérieur", D: "Excentriques : cercles tangents en bas, l’onde part d’un point" }],
  "recolteur-pomme-de-pin": ["recolteur-eau-v2", { A: "Corolle : deux couronnes de pétales qui s'ouvrent la nuit", C: "Entonnoirs : la pomme de pin réduite à quatre écailles empilées" }],
};

const projets = JSON.parse(fs.readFileSync("src/data/projects.json", "utf8"));
for (const [slug, [dossier, vars]] of Object.entries(AJOUTS)) {
  const p = projets.find((x) => x.slug === slug);
  const tf = `src/data/texts/${slug}.json`;
  const t = JSON.parse(fs.readFileSync(tf, "utf8"));
  t.processus ??= [];
  t.etapes ??= {};
  for (const [v, legende] of Object.entries(vars)) {
    const name = `recherche-${v.toLowerCase()}`;
    const src = `/projects/${slug}/${name}.webp`;
    if (p.images.some((i) => i.src === src)) continue;
    const out = `public/projects/${slug}`;
    const img = sharp(path.join(SRC, dossier, "recherches", `${v}.png`));
    const full = await img.clone().webp({ quality: 80 }).toFile(`${out}/${name}.webp`);
    await img.clone().resize({ width: 1000 }).webp({ quality: 78 }).toFile(`${out}/${name}-sm.webp`);
    const n = p.images.length;
    p.images.push({ src, sm: `/projects/${slug}/${name}-sm.webp`, width: full.width, height: full.height });
    while (t.captions.length < n) t.captions.push("");
    t.captions.splice(n, 0, `Recherche de forme en 3D, ${legende}`);
    t.processus.push(n);
    t.etapes[`${name}.webp`] = 3;
    console.log(slug, n, name);
  }
  fs.writeFileSync(tf, JSON.stringify(t, null, 2) + "\n");
}
fs.writeFileSync("src/data/projects.json", JSON.stringify(projets, null, 2) + "\n");
