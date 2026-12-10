// Vérifie la règle du plateau :  node scripts/plateau-test.mjs
import assert from "node:assert/strict";
import { DIRECTIONS, deplace, depart, grille, reservees } from "../src/lib/plateau.ts";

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
assert.deepEqual(reservees(4, 3), [0, 1, 10, 11]);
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
