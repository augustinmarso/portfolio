// Paysage en aplats façon impression (risographie) : ciel, nuages crème, l'arbre de la page, haies, champ.
// Tout est tiré d'un hasard à graine fixe : le dessin est identique à chaque construction.
// Repère : viewBox 1600 × 1000, calé en bas à gauche (l'arbre reste visible sur téléphone).

export const VB = { w: 1600, h: 1000 };
export const COLORS = {
  sky: "#6fa4dd",
  cream: "#f8efe1",
  tree: "#4f86cc",
  hedge: "#f07b4f",
  field: "#9cb26a",
  furrow: "#f2e8d4",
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

// L'arbre : branches nues, comme l'arbre filmé. Chaque branche est un trapèze effilé.
const TRUNK = { x: 330, y: 842 };
function tree() {
  const r = rand(11);
  let d = "";
  const box = { x0: Infinity, y0: Infinity, x1: -Infinity, y1: -Infinity };
  const branch = (x: number, y: number, a: number, len: number, w: number, depth: number) => {
    const x2 = x + Math.cos(a) * len, y2 = y + Math.sin(a) * len;
    const nx = -Math.sin(a), ny = Math.cos(a), w2 = w * 0.62;
    d += `M${f(x + (nx * w) / 2)} ${f(y + (ny * w) / 2)}L${f(x2 + (nx * w2) / 2)} ${f(y2 + (ny * w2) / 2)}L${f(x2 - (nx * w2) / 2)} ${f(y2 - (ny * w2) / 2)}L${f(x - (nx * w) / 2)} ${f(y - (ny * w) / 2)}Z`;
    if (w2 > 3) d += circle(x2, y2, w2 / 2);
    if (depth > 2) {
      box.x0 = Math.min(box.x0, x2); box.x1 = Math.max(box.x1, x2);
      box.y0 = Math.min(box.y0, y2); box.y1 = Math.max(box.y1, y2);
    }
    if (depth === 0 || w2 < 0.9) return;
    const kids = depth > 6 ? 2 : r() < 0.55 ? 3 : 2;
    for (let k = 0; k < kids; k++) {
      const spread = (k / (kids - 1) - 0.5) * (0.85 + r() * 0.5);
      // les branches basses s'ouvrent vers l'horizontale, comme un arbre en plein champ
      const na = a + spread + (r() - 0.5) * 0.35 + (a < -Math.PI / 2 ? -0.06 : 0.06);
      branch(x2, y2, na, len * (0.7 + r() * 0.16), w2 * (0.85 + r() * 0.2), depth - 1);
    }
  };
  branch(TRUNK.x, TRUNK.y + 10, -Math.PI / 2 - 0.04, 110, 30, 9);
  return { d, box };
}
export const TREE = tree();

function clouds() {
  const r = rand(5);
  // un seul banc plein : un contour de bosses (arcs) posé sur une ligne de base qui ondule, fermé en bas
  const base = (x: number) => 700 - Math.sin(x / 300 + 1) * 30 - (x < 600 ? 70 * (1 - x / 600) : 0);
  let x = -60;
  let d = `M-60 900L-60 ${f(base(-60))}`;
  while (x < VB.w + 60) {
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
  for (let x = -20; x < VB.w + 20; x += 9 + r() * 9) {
    const rise = x < 420 ? 4 : x < 760 ? 10 : 18 + ((x - 760) / 840) * 52;
    const gap = x > 420 && x < 520; // une trouée près de l'arbre
    if (gap) continue;
    d += circle(x, 846 - rise * (0.7 + r() * 0.6), 9 + r() * (x > 760 ? 16 : 9));
  }
  d += `M-20 846H${VB.w + 20}V880H-20Z`;
  return d;
}
export const HEDGES = hedges();

const FIELD = "M-20 858C300 836 700 850 1000 846S1450 834 1620 840V1020H-20Z";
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
      preserveAspectRatio="xMinYMax slice"
      className={className}
      aria-hidden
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
      <rect width={VB.w} height={VB.h} fill={COLORS.sky} />
      <g filter="url(#pays-bord)">
        <path d={CLOUDS} fill={COLORS.cream} />
        {STREAKS.map((d) => (
          <path key={d} d={d} fill={COLORS.sky} />
        ))}
        <path d={TREE.d} fill={COLORS.tree} />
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
        height={TREE.box.y1 - TREE.box.y0}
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
