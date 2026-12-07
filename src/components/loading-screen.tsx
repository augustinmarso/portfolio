"use client";

import { useEffect, useState } from "react";
import { cn } from "@/lib/utils";

// Écran de chargement, seulement à l'arrivée sur le site (il fait partie du HTML de départ,
// donc il s'affiche avant même le JavaScript). Logo : huit carrés sur une grille de 3 × 3 avec une
// case vide ; tour à tour, un carré avance d'une case et pousse celui qui est devant lui, comme les
// pastilles du plateau. Animation en CSS pur (calculée ici, écrite dans le HTML de départ).
// Disparaît en fondu dès que la page est chargée (au moins 0,6 s, au plus 3 s) ; sans JavaScript,
// un fondu CSS le retire.

const N = 3; // grille de 3 × 3, case = x + y × 3
const PAS = 14; // côté d'une case (px)
const COTE = 10; // côté d'un carré (px)
// Les poussées, dans l'ordre : [case du carré qui pousse, dx, dy]. La case vide fait le tour du
// bord ; après la dernière, les cases occupées sont les mêmes qu'au départ et la boucle reprend.
const POUSSEES: [number, number, number][] = [
  [0, 1, 0], // rangée du haut vers la droite
  [6, 0, -1], // colonne de gauche vers le haut
  [8, -1, 0], // rangée du bas vers la gauche
  [2, 0, 1], // colonne de droite vers le bas
];
const DEPART = [0, 1, 3, 4, 5, 6, 7, 8]; // la case 2 (en haut à droite) est vide

// Position de chaque carré après chaque poussée : etapes[k][i] = case du carré i après k poussées.
const etapes = [DEPART];
for (const [c, dx, dy] of POUSSEES) {
  const cases = etapes[etapes.length - 1].slice();
  // la file : le carré qui pousse puis ceux devant lui, jusqu'à la case vide
  const file: number[] = [];
  let x = c % N, y = Math.floor(c / N);
  for (let i = cases.indexOf(x + y * N); i >= 0; i = cases.indexOf(x + y * N)) {
    file.push(i);
    x += dx;
    y += dy;
    if (x < 0 || y < 0 || x >= N || y >= N) throw new Error("chargement : poussée hors de la grille");
  }
  for (const i of file) cases[i] += dx + dy * N;
  etapes.push(cases);
}
// contrôle : la boucle reprend sans saut visible (mêmes cases occupées qu'au départ)
if ([...etapes[etapes.length - 1]].sort().join() !== [...DEPART].sort().join()) throw new Error("chargement : la boucle ne se referme pas");

// Une animation par carré : chaque poussée dure 15 % du cycle, puis tout reste immobile jusqu'à la suivante.
const pos = (c: number) => `translate(${(c % N) * PAS}px, ${Math.floor(c / N) * PAS}px)`;
const CSS = DEPART.map((_, i) => {
  const im = POUSSEES.flatMap((_, k) => {
    const t = (k * 100) / POUSSEES.length;
    return [
      `${t}%{transform:${pos(etapes[k][i])};animation-timing-function:cubic-bezier(0.65,0,0.35,1)}`,
      `${t + 15}%{transform:${pos(etapes[k + 1][i])}}`,
    ];
  });
  return `@keyframes pousse-${i}{${im.join("")}100%{transform:${pos(etapes[POUSSEES.length][i])}}}.pousse-${i}{animation:pousse-${i} 2.4s infinite}`;
}).join("");

export function LoadingScreen() {
  const [hidden, setHidden] = useState(false);
  const [gone, setGone] = useState(false);

  useEffect(() => {
    const t0 = performance.now();
    let done = false;
    const finish = () => {
      if (done) return;
      done = true;
      const wait = Math.max(0, 600 - (performance.now() - t0));
      window.setTimeout(() => {
        setHidden(true);
        window.setTimeout(() => setGone(true), 700);
      }, wait);
    };
    if (document.readyState === "complete") finish();
    else window.addEventListener("load", finish, { once: true });
    const cap = window.setTimeout(finish, 3000); // jamais plus de 3 s, même si une image traîne
    return () => {
      window.removeEventListener("load", finish);
      window.clearTimeout(cap);
    };
  }, []);

  if (gone) return null;
  return (
    <div
      aria-hidden
      className={cn(
        "loading-screen fixed inset-0 z-[100] grid place-items-center bg-background transition-opacity duration-700 ease-out",
        hidden && "pointer-events-none opacity-0"
      )}
    >
      <style>{CSS}</style>
      <div className="loading-pousse relative" style={{ width: N * PAS - (PAS - COTE), height: N * PAS - (PAS - COTE) }}>
        {DEPART.map((c, i) => (
          <span
            key={i}
            className={`pousse-${i} absolute left-0 top-0 rounded-[2px] bg-muted-foreground/45`}
            style={{ width: COTE, height: COTE, transform: pos(c) }}
          />
        ))}
      </div>
    </div>
  );
}
