// Règles du plateau (/plateau) : des pastilles sur une grille, une par projet.
// Une case est un numéro : colonne + rangée × nombre de colonnes.

// Taille de la grille pour n pastilles dans une zone de proportion donnée (largeur / hauteur) :
// environ une case vide pour deux pastilles, pour qu'il reste de la place où bouger.
export function grille(n: number, proportion: number) {
  const cases = Math.ceil(n * 1.5);
  const cols = Math.max(2, Math.ceil(Math.sqrt(cases * proportion)));
  return { cols, rows: Math.max(2, Math.ceil(cases / cols)) };
}

// Position de départ : chaque pastille sur une case tirée au hasard, deux pastilles jamais sur la même.
export function depart(n: number, total: number, hasard: () => number = Math.random) {
  const libres = Array.from({ length: total }, (_, k) => k);
  for (let k = 0; k < n; k++) {
    const j = k + Math.floor(hasard() * (total - k)); // mélange de Fisher-Yates, arrêté après n tirages
    [libres[k], libres[j]] = [libres[j], libres[k]];
  }
  return libres.slice(0, n);
}

// Déplace la pastille i d'une case dans une direction tirée au hasard (haut, bas, gauche, droite).
// Les pastilles qui se trouvent devant sont poussées d'une case elles aussi. Une direction n'est
// possible que s'il reste une case vide avant le bord ; si aucune ne l'est, rien ne bouge.
export function deplace(cases: number[], cols: number, rows: number, i: number, hasard: () => number = Math.random) {
  const occupant = new Map(cases.map((c, k) => [c, k]));
  const possibles: { file: number[]; pas: number }[] = [];
  for (const [dx, dy] of [[0, -1], [0, 1], [-1, 0], [1, 0]]) {
    const file = [i]; // la pastille cliquée, puis celles qu'elle pousse
    let x = cases[i] % cols, y = Math.floor(cases[i] / cols);
    for (;;) {
      x += dx;
      y += dy;
      if (x < 0 || y < 0 || x >= cols || y >= rows) break; // le bord : direction impossible
      const k = occupant.get(x + y * cols);
      if (k === undefined) {
        possibles.push({ file, pas: dx + dy * cols });
        break;
      }
      file.push(k);
    }
  }
  if (!possibles.length) return cases;
  const { file, pas } = possibles[Math.floor(hasard() * possibles.length)];
  const suite = cases.slice();
  for (const k of file) suite[k] += pas;
  return suite;
}
