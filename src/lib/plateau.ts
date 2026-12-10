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

// Les quatre directions, en pas de colonne et de rangée.
export const DIRECTIONS = { haut: [0, -1], bas: [0, 1], gauche: [-1, 0], droite: [1, 0] } as const;
export type Direction = keyof typeof DIRECTIONS;

// Les cases du mode d'emploi, gardées vides : les deux du coin en haut à gauche et les deux du coin en bas à droite.
export const reservees = (cols: number, rows: number) => [0, 1, cols * rows - 2, cols * rows - 1];

// Déplace la pastille i d'une case dans la direction choisie. Les pastilles qui se trouvent devant
// sont poussées d'une case elles aussi. Le déplacement n'est possible que s'il reste une case vide
// avant le bord ou une case réservée (murs) ; sinon rien ne bouge (le même tableau est rendu).
export function deplace(cases: number[], cols: number, rows: number, i: number, dir: Direction, murs: number[] = []) {
  const [dx, dy] = DIRECTIONS[dir];
  const occupant = new Map(cases.map((c, k) => [c, k]));
  const file = [i]; // la pastille choisie, puis celles qu'elle pousse
  let x = cases[i] % cols, y = Math.floor(cases[i] / cols);
  for (;;) {
    x += dx;
    y += dy;
    if (x < 0 || y < 0 || x >= cols || y >= rows || murs.includes(x + y * cols)) return cases; // le bord ou un mur : direction impossible
    const k = occupant.get(x + y * cols);
    if (k === undefined) break; // case vide : la file s'arrête là
    file.push(k);
  }
  const suite = cases.slice();
  for (const k of file) suite[k] += dx + dy * cols;
  return suite;
}
