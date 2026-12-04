// Paysage en aplats façon impression (risographie), aux couleurs du site : ciel, nuages, l'arbre de la page,
// haies, champ.
// Tout est tiré d'un hasard à graine fixe : le dessin est identique à chaque construction.
// Repère : viewBox 1600 × 1000, calé en bas à droite (l'arbre reste visible sur téléphone).

export const VB = { w: 1600, h: 1000 };
// le dessin déborde du cadre : pendant le dézoom, les bords du paysage passent à l'écran
const BLEED = 900;
// couleurs du site : bleu #1d1bff, rose #e0709a (traits, sélection), blanc ; deux encres sur papier blanc
export const COLORS = {
  sky: "#1d1bff",
  cream: "#ffffff",
  tree: "#e0709a",
  hedge: "#1d1bff",
  field: "#e0709a",
  furrow: "#ffffff",
};

function rand(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const f = (n: number) => Math.round(n * 10) / 10;
const circle = (x: number, y: number, r: number) =>
  `M${f(x - r)} ${f(y)}a${f(r)} ${f(r)} 0 1 0 ${f(2 * r)} 0a${f(r)} ${f(r)} 0 1 0 ${f(-2 * r)} 0Z`;

// L'arbre, sur le côté droit, dessiné d'après l'arbre filmé : tronc au bord, grandes branches qui partent
// vers la gauche et retombent sous leur poids, une masse de rameaux fins au bout. Les traits sont groupés
// par épaisseur (un chemin par épaisseur) pour garder le SVG léger.
export const TRUNK = { x: 1530, y: 880 };
function tree() {
  const r = rand(21);
  const parts = new Map<number, string>();
  const box = { x0: Infinity, y0: Infinity, x1: -Infinity, y1: -Infinity };
  const line = (x1: number, y1: number, x2: number, y2: number, w: number) => {
    const k = w >= 4 ? Math.round(w) : Math.max(0.7, Math.round(w * 2) / 2);
    parts.set(k, (parts.get(k) ?? "") + `M${f(x1)} ${f(y1)}L${f(x2)} ${f(y2)}`);
  };
  const grow = (x: number, y: number, a: number, len: number, w: number, depth: number) => {
    const n = w > 6 ? 4 : w > 2.5 ? 2 : 1;
    const bend = (r() - 0.5) * 0.6;
    for (let i = 0; i < n; i++) {
      // les branches fines plient vers le bas (angle mesuré depuis +x, y vers le bas)
      // (on arrête de plier une fois qu'elle pointe nettement vers le bas)
      if (Math.sin(a) < 0.35) a += 0.07 * (1 - Math.min(1, w / 16)) * Math.sin(Math.PI / 2 - a);
      a += bend / n;
      const x2 = x + (Math.cos(a) * len) / n, y2 = y + (Math.sin(a) * len) / n;
      line(x, y, x2, y2, w * (1 - (0.25 * i) / n));
      x = x2;
      y = y2;
    }
    if (depth <= 3) {
      box.x0 = Math.min(box.x0, x); box.x1 = Math.max(box.x1, x);
      box.y0 = Math.min(box.y0, y); box.y1 = Math.max(box.y1, y);
    }
    if (depth === 0) return;
    const kids = r() < 0.35 ? 3 : 2;
    for (let k = 0; k < kids; k++) {
      const na = a + (k / (kids - 1) - 0.5) * (0.6 + r() * 0.6) + (r() - 0.5) * 0.3;
      grow(x, y, na, len * (0.56 + r() * 0.14), w * (0.6 + r() * 0.12), depth - 1);
    }
  };
  // tronc, légèrement penché vers la gauche
  const T = [[TRUNK.x, TRUNK.y], [1524, 820], [1514, 760], [1504, 700], [1498, 640]];
  for (let i = 0; i < T.length - 1; i++) line(T[i][0], T[i][1], T[i + 1][0], T[i + 1][1], 30 - i * 4);
  // grandes branches : [hauteur sur le tronc, angle, longueur, épaisseur, profondeur]
  const limbs: [number, number, number, number, number][] = [
    [1, Math.PI - 0.3, 185, 14, 6], // la basse, qui part presque à l'horizontale et retombe
    [2, -2.6, 175, 13, 6],
    [2, -0.75, 90, 8, 5], // vers la droite, coupée par le bord
    [3, -2.2, 160, 12, 6],
    [4, -1.9, 140, 14, 6],
    [4, -1.3, 115, 10, 5],
  ];
  for (const [i, a, len, w, d] of limbs) grow(T[i][0], T[i][1], a, len, w, d);
  return { parts: [...parts].sort((p, q) => q[0] - p[0]), box };
}
export const TREE = tree();

function clouds() {
  const r = rand(5);
  // un seul banc plein : un contour de bosses (arcs) posé sur une ligne de base qui ondule, fermé en bas
  const base = (x: number) => 700 - Math.sin(x / 300 + 1) * 30 - (x < 600 ? 70 * (1 - Math.max(0, x) / 600) : 0);
  let x = -BLEED;
  let d = `M${-BLEED} 900L${-BLEED} ${f(base(-BLEED))}`;
  while (x < VB.w + BLEED) {
    const w = 110 + r() * 170;
    const x2 = x + w, y2 = base(x2) - (r() - 0.5) * 30;
    const rad = w / 2 + 8 + r() * 30;
    d += `A${f(rad)} ${f(rad * (0.85 + r() * 0.3))} 0 0 1 ${f(x2)} ${f(y2)}`;
    x = x2;
  }
  d += `L${f(x)} 900Z`;
  // nuages isolés : petites bosses sur une base plate
  const puff = (px: number, py: number, w: number) => {
    let e = `M${px} ${py}`, cx = px;
    while (cx < px + w) {
      const s = Math.min(px + w - cx, 30 + r() * 40);
      e += `a${f(s / 2 + 4)} ${f(s / 2 + 4)} 0 0 1 ${f(s)} 0`;
      cx += s;
    }
    return e + "Z";
  };
  d += puff(1150, 500, 190) + puff(660, 540, 70) + puff(250, 430, 60);
  return d;
}
export const CLOUDS = clouds();

// traits de ciel dans les nuages (les découpes du tampon) et filaments
const STREAKS = [
  "M640 760q160 -18 300 -4q-150 14 -300 4Z",
  "M1000 735q130 -12 240 2q-120 6 -240 -2Z",
  "M1290 700q90 -30 170 -22q-80 8 -170 22Z",
  "M560 600q60 -22 130 -18q-60 6 -130 18Z",
  "M1380 470q40 -26 90 -30q-36 16 -90 30Z",
];

function hedges() {
  const r = rand(9);
  let d = "";
  // haie basse à gauche, qui monte vers la droite
  for (let x = -20 - BLEED; x < VB.w + BLEED; x += 9 + r() * 9) {
    const rise = x < 420 ? 4 : x < 760 ? 10 : 18 + ((x - 760) / 840) * 52;
    d += circle(x, 846 - rise * (0.7 + r() * 0.6), 9 + r() * (x > 760 ? 16 : 9));
  }
  d += `M${-20 - BLEED} 846H${VB.w + BLEED}V880H${-20 - BLEED}Z`;
  return d;
}
export const HEDGES = hedges();

const FIELD = "M-920 858C300 836 700 850 1000 846S1450 834 2500 840V1900H-920Z";
function furrows() {
  const r = rand(3);
  // bandes crème en éventail, larges au premier plan, fines vers l'horizon (point de fuite à droite)
  const vx = 1350, vy = 846;
  const out: string[] = [];
  for (let i = 0; i < 16; i++) {
    const bx = -500 + i * 150 + r() * 60, w = 14 + r() * 26;
    const t0 = 0.08 + r() * 0.3, t1 = 0.55 + r() * 0.4; // morceau de bande, de t0 à t1 vers le point de fuite
    const p = (t: number, o: number) => {
      const x = bx + o + (vx - bx - o) * t, y = 1010 + (vy - 1010) * t;
      return `${f(x)} ${f(y - Math.sin(t * Math.PI) * 18)}`;
    };
    out.push(`M${p(t0, 0)}L${p(t1, 0)}L${p(t1, w * (1 - t1))}L${p(t0, w)}Z`);
  }
  return out.join("");
}
const FURROWS = furrows();

export function Landscape({ className }: { className?: string }) {
  return (
    <svg
      viewBox={`0 0 ${VB.w} ${VB.h}`}
      preserveAspectRatio="xMaxYMax slice"
      className={className}
      aria-hidden
      overflow="visible"
    >
      <defs>
        {/* bords irréguliers d'un tampon */}
        <filter id="pays-bord" x="-5%" y="-5%" width="110%" height="110%">
          <feTurbulence type="fractalNoise" baseFrequency="0.035" numOctaves="2" seed="4" />
          <feDisplacementMap in="SourceGraphic" scale="5" />
        </filter>
        <clipPath id="pays-champ">
          <path d={FIELD} />
        </clipPath>
      </defs>
      <rect x={-BLEED} y={-VB.h} width={VB.w + 2 * BLEED} height={2 * VB.h} fill={COLORS.sky} />
      <g filter="url(#pays-bord)">
        <path d={CLOUDS} fill={COLORS.cream} />
        {STREAKS.map((d) => (
          <path key={d} d={d} fill={COLORS.sky} />
        ))}
        <g stroke={COLORS.tree} fill="none" strokeLinecap="round">
          {TREE.parts.map(([w, d]) => (
            <path key={w} d={d} strokeWidth={w} />
          ))}
        </g>
        <path d={HEDGES} fill={COLORS.hedge} />
        <path d={FIELD} fill={COLORS.field} />
        <path d={FURROWS} fill={COLORS.furrow} clipPath="url(#pays-champ)" />
      </g>
      {/* repère invisible : la couronne de l'arbre, cible du dézoom depuis la vidéo */}
      <rect
        data-couronne
        x={TREE.box.x0}
        y={TREE.box.y0}
        width={TREE.box.x1 - TREE.box.x0}
        height={Math.min(TREE.box.y1, 840) - TREE.box.y0} // ce qui retombe sous la haie est caché
        fill="none"
      />
    </svg>
  );
}

// Grain du papier et de l'encre, à poser par-dessus tout le paysage (ciel prolongé compris).
export function Grain({ className }: { className?: string }) {
  return (
    <svg className={className} aria-hidden>
      <filter id="pays-grain">
        <feTurbulence type="fractalNoise" baseFrequency="0.85" numOctaves="2" seed="2" />
        <feColorMatrix values="0 0 0 0 0.2  0 0 0 0 0.2  0 0 0 0 0.25  0 0 0 -2.2 1.25" />
      </filter>
      <rect width="100%" height="100%" filter="url(#pays-grain)" opacity="0.24" />
    </svg>
  );
}
