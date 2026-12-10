// Vérifie la règle du plateau :  node scripts/plateau-test.mjs
import assert from "node:assert/strict";
import { DIRECTIONS, deplace, depart, grille, resserre, separe } from "../src/lib/plateau.ts";

// grille 3 × 3, pastilles 0, 1, 2 sur la rangée du haut (cases 0, 1, 2)
const g = [0, 1, 2];
// le coin en haut à gauche : vers la droite la rangée est pleine jusqu'au bord, vers le haut c'est le bord
assert.equal(deplace(g, 3, 3, 0, "droite"), g);
assert.equal(deplace(g, 3, 3, 0, "haut"), g);
assert.equal(deplace(g, 3, 3, 0, "gauche"), g);
assert.deepEqual(deplace(g, 3, 3, 0, "bas"), [3, 1, 2]);
// pousser : 0 en case 0, 1 en case 1, la case 2 est vide → vers la droite, les deux avancent
assert.deepEqual(deplace([0, 1], 3, 3, 0, "droite"), [1, 2]);
// pousser vers le bas dans une colonne : 0 pousse 3, la case 6 est vide
assert.deepEqual(deplace([0, 3], 3, 3, 0, "bas"), [3, 6]);
// un mur arrête comme le bord : 0 ne peut pas entrer dans la case 1, ni y pousser
const seul = [0], deux = [0, 1];
assert.equal(deplace(seul, 3, 3, 0, "droite", [1]), seul);
assert.equal(deplace(deux, 3, 3, 0, "droite", [2]), deux);
assert.deepEqual(deplace(seul, 3, 3, 0, "bas", [1]), [3]);
// grille rétrécie de 4 à 3 colonnes : la pastille de la colonne 3 rentre et pousse sa rangée vers la case vide
// rangée 0 : [a, b, _, d] → d rentre en x=2, la case 2 était vide → [a, b, d]
assert.deepEqual(resserre([0, 1, 3], 4, 3, 2), [0, 1, 2]);
// rangée 0 pleine [a, b, c, d] sur 4 colonnes, rangée 1 vide → d va dans la rangée voisine
assert.deepEqual(resserre([0, 1, 2, 3], 4, 3, 2), [0, 1, 2, 5]);
// rangée 0 : [_, b, c, d] → d rentre en x=2 et pousse c puis b vers la gauche
assert.deepEqual(resserre([1, 2, 3], 4, 3, 1), [0, 1, 2]);
// un mur en case 0 : la file ne peut pas y aller, d passe à la rangée suivante
assert.deepEqual(resserre([1, 2, 3], 4, 3, 2, [0]), [1, 2, 5]);
// mille tailles au hasard : jamais deux pastilles sur la même case, jamais sur un mur, toujours dans la grille
{
  let c2 = depart(24, 10 * 5).filter((x) => x > 1).slice(0, 20), cl = 10;
  for (let n = 0; n < 1000; n++) {
    const nc = 5 + Math.floor(Math.random() * 8), nr = Math.ceil(24 / nc) + 1;
    c2 = resserre(c2, cl, nc, nr, [0, 1]);
    cl = nc;
    assert.equal(new Set(c2).size, c2.length);
    assert.ok(c2.every((x) => x >= 2 && x < nc * nr));
  }
}
// séparer : grille 3 × 2 (cases 0 1 2 / 3 4 5) ; pastilles en 1, 4, 5 ; la 1 et la 5 sont « dedans »
// colonnes : 0,3 | 1,4 | 2,5 → la 1 et la 5 vont en 0 puis 3 (gauche), la 4 va tout à droite (5)
assert.deepEqual(separe([1, 4, 5], [true, false, true], 3, 2), [0, 5, 3]);
// un mur en 0 : la gauche commence en 3
assert.deepEqual(separe([1, 4, 5], [true, false, true], 3, 2, [0]), [3, 5, 1]);
// toujours des cases différentes, jamais sur un mur
{
  const c3 = depart(20, 8 * 5), d3 = c3.map(() => Math.random() < 0.4), s3 = separe(c3, d3, 8, 5, [10, 11]);
  assert.equal(new Set(s3).size, 20);
  assert.ok(s3.every((x) => x !== 10 && x !== 11 && x >= 0 && x < 40));
  // toutes les « dedans » sont à gauche de toutes les autres
  const gx = Math.max(...s3.filter((_, k) => d3[k]).map((x) => x % 8)), dx = Math.min(...s3.filter((_, k) => !d3[k]).map((x) => x % 8));
  assert.ok(gx <= dx);
}
// plateau plein : rien ne bouge
const plein = [0, 1, 2, 3];
for (const d of Object.keys(DIRECTIONS)) assert.equal(deplace(plein, 2, 2, 0, d), plein);
// mille coups au hasard : jamais deux pastilles sur la même case, jamais hors de la grille
const { cols, rows } = grille(24, 16 / 9);
// départ au hasard : 24 cases différentes, toutes dans la grille, et pas deux fois le même tirage
let c = depart(24, cols * rows);
assert.equal(new Set(c).size, 24);
assert.ok(c.every((x) => Number.isInteger(x) && x >= 0 && x < cols * rows));
assert.notDeepEqual(depart(24, cols * rows), depart(24, cols * rows));
// tirage extrême (le hasard rend 0 puis presque 1) : toujours dans la grille
assert.deepEqual(depart(3, 5, () => 0), [0, 1, 2]);
assert.ok(depart(5, 5, () => 0.9999).every((x) => x >= 0 && x < 5));
for (let n = 0; n < 1000; n++) {
  const avant = c;
  c = deplace(c, cols, rows, n % 24, Object.keys(DIRECTIONS)[Math.floor(Math.random() * 4)]);
  assert.equal(new Set(c).size, 24);
  assert.ok(c.every((x) => x >= 0 && x < cols * rows));
  // la pastille cliquée a bougé d'exactement une case (ou rien n'a bougé), sans passer d'un bord à l'autre
  const d = Math.abs(c[n % 24] - avant[n % 24]);
  assert.ok(d === 0 || d === cols || (d === 1 && Math.floor(c[n % 24] / cols) === Math.floor(avant[n % 24] / cols)));
}
console.log("plateau : règle vérifiée", { cols, rows });
