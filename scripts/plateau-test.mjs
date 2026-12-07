// Vérifie la règle du plateau :  node scripts/plateau-test.mjs
import assert from "node:assert/strict";
import { deplace, depart, grille } from "../src/lib/plateau.ts";

// grille 3 × 3, pastilles 0, 1, 2 sur la rangée du haut (cases 0, 1, 2)
const g = [0, 1, 2];
// le coin en haut à gauche ne peut aller qu'en bas : la droite est pleine jusqu'au bord
assert.deepEqual(deplace(g, 3, 3, 0, () => 0), [3, 1, 2]);
assert.deepEqual(deplace(g, 3, 3, 0, () => 0.99), [3, 1, 2]);
// pousser : 0 en case 0, 1 en case 1, la case 2 est vide → vers la droite, les deux avancent
assert.deepEqual(deplace([0, 1], 3, 3, 0, () => 0.99), [1, 2]);
// plateau plein : rien ne bouge
const plein = [0, 1, 2, 3];
assert.equal(deplace(plein, 2, 2, 0), plein);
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
  c = deplace(c, cols, rows, n % 24);
  assert.equal(new Set(c).size, 24);
  assert.ok(c.every((x) => x >= 0 && x < cols * rows));
  // la pastille cliquée a bougé d'exactement une case (ou rien n'a bougé), sans passer d'un bord à l'autre
  const d = Math.abs(c[n % 24] - avant[n % 24]);
  assert.ok(d === 0 || d === cols || (d === 1 && Math.floor(c[n % 24] / cols) === Math.floor(avant[n % 24] / cols)));
}
console.log("plateau : règle vérifiée", { cols, rows });
