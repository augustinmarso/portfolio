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

// La grille change de taille (fenêtre élargie ou rétrécie) : chaque pastille garde sa colonne et sa rangée si elles existent encore.
// Celles qui tombent dehors rentrent par le bord le plus proche et poussent les autres sur leur rangée, vers la droite ou vers la gauche
// (du côté de la case vide la plus proche) : de proche en proche, comme un effet papillon. Une rangée pleine (ou fermée par un mur)
// renvoie à la rangée voisine. Rendu : les nouvelles cases, dans le même ordre.
export function resserre(cases: number[], ancienCols: number, cols: number, rows: number, murs: number[] = []) {
  const place = new Map<number, number>(); // case → pastille
  const ou = (x: number, y: number) => x + y * cols;
  const dehors: number[] = [];
  cases.forEach((c, k) => {
    const x = c % ancienCols, y = Math.floor(c / ancienCols);
    if (x < cols && y < rows && !murs.includes(ou(x, y))) place.set(ou(x, y), k);
    else dehors.push(k);
  });
  // les plus à droite rentrent les premières : elles poussent celles qui suivent
  dehors.sort((a, b) => (cases[b] % ancienCols) - (cases[a] % ancienCols));
  for (const k of dehors) {
    const x = Math.min(cases[k] % ancienCols, cols - 1), y0 = Math.min(Math.floor(cases[k] / ancienCols), rows - 1);
    // la rangée d'origine d'abord, puis ses voisines de plus en plus loin
    const rangees = Array.from({ length: rows }, (_, r) => r).sort((a, b) => Math.abs(a - y0) - Math.abs(b - y0));
    let fait = false;
    for (const y of rangees) {
      // la case vide la plus proche de x sur cette rangée, sans traverser un mur
      let vide = -1;
      for (let d = 0; d < cols && vide < 0; d++) {
        for (const v of d ? [x - d, x + d] : [x]) {
          if (v < 0 || v >= cols) continue;
          const pas = Math.sign(v - x);
          let libre = true;
          for (let u = x; u !== v + pas && pas !== 0; u += pas) if (murs.includes(ou(u, y))) libre = false;
          if (!pas && murs.includes(ou(x, y))) libre = false;
          if (libre && !place.has(ou(v, y))) { vide = v; break; }
        }
      }
      if (vide < 0) continue;
      // la file entre x et la case vide glisse d'une case vers elle, la pastille prend x
      const pas = Math.sign(vide - x);
      for (let u = vide; u !== x; u -= pas) place.set(ou(u, y), place.get(ou(u - pas, y))!);
      place.set(ou(x, y), k);
      fait = true;
      break;
    }
    if (!fait) throw new Error("plateau : plus de place pour toutes les pastilles");
  }
  const suite = cases.slice();
  for (const [c, k] of place) suite[k] = c;
  return suite;
}

// Tag choisi : les pastilles « dedans » vont à gauche, colonne après colonne, les autres à droite, dans le même ordre
// qu'avant (de gauche à droite puis de haut en bas) ; le vide reste au milieu. Les murs (cases du mode d'emploi) restent libres.
export function separe(cases: number[], dedans: boolean[], cols: number, rows: number, murs: number[] = []) {
  const parColonne = (a: number, b: number) => (a % cols) - (b % cols) || a - b;
  const ordre = Array.from({ length: cols * rows }, (_, c) => c).filter((c) => !murs.includes(c)).sort(parColonne);
  const ids = cases.map((_, k) => k).sort((a, b) => parColonne(cases[a], cases[b]));
  const gauche = ids.filter((k) => dedans[k]), droite = ids.filter((k) => !dedans[k]);
  if (gauche.length + droite.length > ordre.length) return cases;
  const suite = cases.slice();
  gauche.forEach((k, j) => (suite[k] = ordre[j]));
  droite.forEach((k, j) => (suite[k] = ordre[ordre.length - droite.length + j]));
  return suite;
}
