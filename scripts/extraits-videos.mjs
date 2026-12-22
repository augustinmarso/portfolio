// Extraits muets et légers des vidéos des projets, pour le bento « vidéos » de l'accueil (les films entiers font 27 Mo).
// node scripts/extraits-videos.mjs : refait public/videos/bento/<nom>.mp4 + .jpg pour chaque film de public/videos
// et chaque image animée de GIFS (<slug>-gif).
import { execFile } from "node:child_process";
import { promises as fs } from "node:fs";
import os from "node:os";
import path from "node:path";
import { promisify } from "node:util";
import sharp from "sharp";
const run = promisify(execFile);
const VIDEOS = path.resolve(import.meta.dirname, "../public/videos");
// passage choisi : [début, durée] en secondes, recadrage éventuel (kai : sans les panneaux de Blender) ; sinon les 10 premières secondes
const PASSAGE = {
  "quatre-pieds-par-terre-boucle": [7, 10],
  "points-de-vue-boucle": [14, 9],
  ludilove: [48, 10],
  "de-passager-a-equipier": [2, 10],
  "montre-aiguilles-en-chaine": [4, 8],
  "cylinder-chair-boucle": [5, 9],
  kai: [0, 10, "crop=1470:806:66:88"],
};
// images animées des pages projet : fichier, recadrage (sans les barres d'outils de Rhino)
const PROJETS = path.resolve(import.meta.dirname, "../public/projects");
const GIFS = {
  "cylinder-chair": ["02.webp"],
  "le-choix-de-malo": ["07.webp"],
  "collection-d-objets-liturgiques": ["11.gif", "crop=1010:530:40:114"],
  "open-mind": ["15.gif", "crop=1270:660:60:146"],
};
const noms = (await fs.readdir(VIDEOS)).filter((f) => f.endsWith(".mp4")).map((f) => f.slice(0, -4));
await fs.mkdir(path.join(VIDEOS, "bento"), { recursive: true });
async function extrait(n, entree, cadre) {
  const sortie = path.join(VIDEOS, "bento", n);
  // 640 px pour le plus grand des côtés, 960 px pour la chaise, la plus grande case
  const cote = n === "quatre-pieds-par-terre-boucle" ? 960 : 640;
  const vf = [cadre, `scale=${cote}:${cote}:force_original_aspect_ratio=decrease:force_divisible_by=2`, "fps=24"].filter(Boolean).join(",");
  await run("ffmpeg", ["-y", "-v", "error", ...entree, "-an", "-vf", vf, "-c:v", "libx264", "-crf", "27", "-preset", "slow", "-pix_fmt", "yuv420p", "-map_metadata", "-1", "-movflags", "+faststart", `${sortie}.mp4`].map(String));
  await run("ffmpeg", ["-y", "-v", "error", "-i", `${sortie}.mp4`, "-frames:v", "1", "-q:v", "4", `${sortie}.jpg`]);
}
// ffmpeg ne lit pas toujours le webp animé : ses images sont sorties une à une, avec leur durée
async function gif([slug, [fichier, cadre]]) {
  const source = path.join(PROJETS, slug, fichier);
  const tmp = await fs.mkdtemp(path.join(os.tmpdir(), "gif-"));
  const { pages, delay } = await sharp(source).metadata();
  let liste = "";
  for (let i = 0; i < pages; i++) {
    await sharp(source, { page: i }).png().toFile(path.join(tmp, `${i}.png`));
    liste += `file '${i}.png'\nduration ${delay[i] / 1000}\n`;
  }
  await fs.writeFile(path.join(tmp, "liste.txt"), `${liste}file '${pages - 1}.png'\n`); // la dernière durée ne compte que si l'image est répétée
  await extrait(`${slug}-gif`, ["-f", "concat", "-i", path.join(tmp, "liste.txt")], cadre);
  await fs.rm(tmp, { recursive: true });
}
await Promise.all([
  ...noms.map((n) => {
    const [debut, duree, cadre] = PASSAGE[n] ?? [0, 10];
    return extrait(n, ["-ss", debut, "-t", duree, "-i", path.join(VIDEOS, `${n}.mp4`)], cadre);
  }),
  ...Object.entries(GIFS).map(gif),
]);
console.log(`${noms.length} extraits, ${Object.keys(GIFS).length} gifs`);
