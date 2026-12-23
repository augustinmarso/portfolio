// Le jeu du dinosaure de Chrome, porté depuis Chromium (components/neterror/resources/offline.js).
// Copyright 2014 The Chromium Authors, licence BSD : public/dino/LICENSE.txt.
// Mêmes constantes, mêmes sons, même planche d'images ; un pélican peut remplacer le dinosaure (pelican.png, dessiné par scripts/pelican.py). Deux différences de règle : le premier obstacle arrive tout de suite
// (Chrome laisse 3 s de piste vide, CLEAR_TIME), et chaque cactus est un projet
// détouré (public/projects/<slug>/dino.webp, tailles dans src/data/dino.json), tiré dans un paquet mélangé
// pour que tous passent avant qu'un projet revienne.

export type Cactus = { slug: string; src: string; w: number; h: number };
export type Perso = "dinosaure" | "pelican";
export type Etat = "attente" | "jeu" | "pause" | "perdu";
// touche : le projet percuté, ou null pour un ptérodactyle
export type Rappels = { etat: (e: Etat, touche: string | null) => void; nuit: (n: boolean) => void };

type Boite = [x: number, y: number, w: number, h: number];
type Obstacle = {
  slug: string | null; img: HTMLImageElement | null;
  x: number; y: number; w: number; h: number; boites: Boite[];
  ecart: number; decalage: number; image: number; temps: number; suivi: boolean;
};

export const HAUTEUR = 150;
export const LARGEUR = 600;
const FPS = 60;
const MS = 1000 / FPS;
const C = {
  ACCELERATION: 0.001, CLEAR_TIME: 0, GAMEOVER_CLEAR_TIME: 750, GAP: 0.6, MAX_GAP: 1.5, MIN_GAP: 120,
  INVERT_FADE: 12000, INVERT_DISTANCE: 700, MAX_SPEED: 13, SPEED: 6, MOBILE_SPEED: 1.2,
  GRAVITY: 0.6, JUMP: -10, DROP: -5, JUMP_LIMIT: 30, SPEED_DROP: 3,
  DINO_W: 44, DINO_H: 47, DINO_X: 50, DINO_W_BAISSE: 59, SOL: 140, SOL_DINO: 93, INTRO: 400,
  CLOUD_SPEED: 0.2, CLOUD_FREQ: 0.5, MAX_CLOUDS: 6,
  BIRD_MIN_SPEED: 8.5, BIRD_GAP: 150, BIRD_OFFSET: 0.8, SCORE: 0.025, FLASH: 250,
};
// place de chaque dessin dans la planche (écran haute densité : tout y est deux fois plus grand)
const S = {
  NUAGE: [166, 2], HORIZON: [2, 104], LUNE: [954, 2], OISEAU: [260, 2],
  REJOUER: [2, 2], TEXTE: [1294, 2], DINO: [1678, 2], ETOILE: [1276, 2],
} as const;
const IMAGES = {
  attente: { x: [44, 0], ms: 1000 / 3 }, course: { x: [88, 132], ms: 1000 / 12 }, saut: { x: [0], ms: MS },
  baisse: { x: [264, 323], ms: 125 }, perdu: { x: [220], ms: MS },
};
const PHASES = [140, 120, 100, 60, 40, 20, 0];
const B_DEBOUT: Record<Perso, Boite[]> = {
  dinosaure: [[22, 0, 17, 16], [1, 18, 30, 9], [10, 35, 14, 8], [1, 24, 29, 5], [5, 30, 21, 4], [9, 34, 15, 4]],
  pelican: [[18, 1, 16, 8], [24, 7, 18, 10], [26, 17, 12, 4], [18, 9, 6, 12], [1, 22, 24, 12], [10, 34, 13, 10]], // tête, bec, poche, cou, corps, pattes
};
const B_BAISSE: Record<Perso, Boite[]> = { dinosaure: [[1, 18, 55, 25]], pelican: [[1, 23, 55, 20]] };
const B_OISEAU: Boite[] = [[15, 15, 16, 5], [18, 21, 24, 6], [2, 14, 4, 3], [6, 10, 4, 7], [10, 8, 6, 9]];

const hasard = (a: number, b: number) => Math.floor(Math.random() * (b - a + 1)) + a;
const croise = (a: Boite, b: Boite) => a[0] < b[0] + b[2] && a[0] + a[2] > b[0] && a[1] < b[1] + b[3] && a[1] + a[3] > b[1];
const RECORD = "dino-record";

// Boîtes de collision d'un projet : une colonne tous les 4 px, du premier au dernier point opaque.
function boitesDe(img: HTMLImageElement, w: number, h: number): Boite[] {
  const c = document.createElement("canvas");
  c.width = Math.ceil(w); c.height = Math.ceil(h);
  const x = c.getContext("2d", { willReadFrequently: true })!;
  x.drawImage(img, 0, 0, w, h);
  const d = x.getImageData(0, 0, c.width, c.height).data;
  const r: Boite[] = [];
  for (let gx = 0; gx < c.width; gx += 4) {
    let haut = -1, bas = -1;
    for (let py = 0; py < c.height; py++)
      for (let px = gx; px < Math.min(gx + 4, c.width); px++)
        if (d[(py * c.width + px) * 4 + 3] > 128) { if (haut < 0) haut = py; bas = py; }
    if (haut >= 0) r.push([gx, haut, Math.min(4, c.width - gx), bas - haut + 1]);
  }
  return r;
}

export class Trex {
  private ctx: CanvasRenderingContext2D;
  private jour!: CanvasImageSource;
  private noir!: CanvasImageSource; // la même planche en négatif, pour la nuit (les projets gardent leurs couleurs)
  private planches: Partial<Record<Perso, { jour: CanvasImageSource; noir: CanvasImageSource }>> = {};
  private paquet: Cactus[] = [];
  private images = new Map<string, { img: HTMLImageElement; boites: Boite[] }>();
  private raf = 0;
  private avant = 0;
  private mort = false;
  private pret = false;
  private son: AudioContext | null = null;
  private sons: Partial<Record<"press" | "hit" | "reached", AudioBuffer>> = {};
  private largeur = LARGEUR;
  etat: Etat = "attente";

  // partie
  private vitesse = C.SPEED;
  private temps = 0;
  private distance = 0;
  private record = 0;
  private intro = 0; // temps passé dans l'ouverture du décor
  private ouvert = false; // le décor s'est ouvert (premier saut fini)
  private obstacles: Obstacle[] = [];
  private oiseaux = 0; // ptérodactyles à la suite
  private nuages: { x: number; y: number; ecart: number }[] = [];
  private sol = { x: [0, 600], src: [0, 600] };
  private nuit = { on: false, t: 0, phase: 0, opacite: 0, x: 0, etoiles: [] as { x: number; y: number }[] };
  private eclat = { on: false, t: 0, n: 0, score: 0 };
  // dinosaure
  private d = { x: 0, y: C.SOL_DINO, v: 0, saute: false, baisse: false, chute: false, mini: false, sauts: 0, anim: "attente" as keyof typeof IMAGES, i: 0, t: 0, cligne: 0 };

  constructor(private canvas: HTMLCanvasElement, private base: string, private cactus: Cactus[], private rappels: Rappels, private perso: Perso = "dinosaure") {
    this.ctx = canvas.getContext("2d")!;
    try { this.record = Number(localStorage.getItem(RECORD)) || 0; } catch {}
    this.d.cligne = performance.now() + Math.random() * 7000;
    this.planche(this.perso);
    this.charge(cactus);
  }

  private planche(p: Perso) {
    const s = new Image();
    s.onload = () => {
      if (this.mort) return;
      const c = document.createElement("canvas");
      c.width = s.naturalWidth; c.height = s.naturalHeight;
      const x = c.getContext("2d")!;
      x.filter = "invert(1)";
      x.drawImage(s, 0, 0);
      if (x.filter !== "invert(1)") { // Safari n'a pas de filtre de canvas : négatif par mélange, puis on remet la transparence
        x.globalCompositeOperation = "difference"; x.fillStyle = "#fff"; x.fillRect(0, 0, c.width, c.height);
        x.globalCompositeOperation = "destination-in"; x.drawImage(s, 0, 0);
      }
      this.planches[p] = { jour: s, noir: c };
      if (p === this.perso) this.habille();
    };
    s.src = `${this.base}/dino/${p === "pelican" ? "pelican" : "sprite"}.png`;
  }
  private habille() {
    const p = this.planches[this.perso];
    if (!p) return; // pas encore chargée : elle s'habille en arrivant
    this.jour = p.jour; this.noir = p.noir;
    if (this.pret) this.dessine();
    else { this.pret = true; this.boucle(performance.now()); }
  }
  // le personnage : le dinosaure de Chrome ou le pélican (gardé en réserve : plus rien ne le propose sur le site)
  incarne(p: Perso) { if (p !== this.perso) { this.perso = p; if (this.planches[p]) this.habille(); else this.planche(p); } }

  // projets en jeu (la ligne des années peut en retirer)
  charge(cactus: Cactus[]) {
    this.cactus = cactus;
    this.paquet = [];
    for (const c of cactus) {
      if (this.images.has(c.slug)) continue;
      const img = new Image();
      img.onload = () => this.images.set(c.slug, { img, boites: boitesDe(img, c.w, c.h) });
      img.src = c.src;
    }
  }

  // taille : largeur du jeu (600 au plus) ; echelle : points d'écran par unité de jeu
  taille(largeur: number, echelle: number) {
    this.largeur = largeur;
    this.canvas.width = Math.round(largeur * echelle);
    this.canvas.height = Math.round(HAUTEUR * echelle);
    this.ctx.setTransform(echelle, 0, 0, echelle, 0, 0);
    if (this.etat !== "jeu") this.vitesse = this.vitesseDe(C.SPEED);
    if (this.pret) this.dessine();
  }

  detruit() {
    this.mort = true;
    cancelAnimationFrame(this.raf);
    this.son?.close();
  }

  private vitesseDe(v: number) {
    return this.largeur < LARGEUR ? Math.min(v, (v * this.largeur / LARGEUR) * C.MOBILE_SPEED) : v;
  }
  private change(e: Etat, touche: string | null = null) { this.etat = e; this.rappels.etat(e, touche); }

  // --- commandes ---
  saute() {
    if (!this.pret) return;
    if (this.etat === "attente") { this.chargeSons(); this.change("jeu"); this.relance(); }
    else if (this.etat === "pause") { this.reprend(); return; }
    else if (this.etat === "perdu") { if (performance.now() - this.avant >= C.GAMEOVER_CLEAR_TIME) this.rejoue(); return; }
    const d = this.d;
    if (d.saute || d.baisse) return;
    this.joue("press");
    this.anime("saut");
    d.v = C.JUMP - this.vitesse / 10;
    d.saute = true; d.mini = false; d.chute = false;
  }
  lache() {
    if (this.d.mini && this.d.v < C.DROP) this.d.v = C.DROP; // saut court
  }
  baisse(on: boolean) {
    const d = this.d;
    if (!on) { d.chute = false; if (d.baisse) { d.baisse = false; if (this.etat === "jeu") this.anime("course"); } return; }
    if (this.etat !== "jeu") return;
    if (d.saute) { if (!d.chute) { d.chute = true; d.v = 1; } }
    else if (!d.baisse) { d.baisse = true; this.anime("baisse"); }
  }
  pause() { if (this.etat === "jeu") { cancelAnimationFrame(this.raf); this.change("pause"); } }
  reprend() { if (this.etat === "pause") { this.poseDino(); this.change("jeu"); this.relance(); } }
  rejoue() {
    this.temps = 0; this.distance = 0; this.vitesse = this.vitesseDe(C.SPEED);
    this.obstacles = []; this.oiseaux = 0;
    this.sol = { x: [0, 600], src: [0, 600] };
    this.eclat = { on: false, t: 0, n: 0, score: 0 };
    this.nuit.phase = 0; this.nuit.opacite = 0; this.nuit.t = 0;
    this.passeNuit(false);
    this.poseDino();
    this.d.baisse = false;
    this.joue("press");
    this.change("jeu");
    this.relance();
  }

  // --- sons (Ogg : sans effet sur un navigateur qui ne le lit pas, comme dans Chrome sur iPhone) ---
  private chargeSons() {
    try { this.son = new AudioContext(); } catch { return; }
    const ctx = this.son;
    for (const n of ["press", "hit", "reached"] as const)
      fetch(`${this.base}/dino/${n}.ogg`).then((r) => r.arrayBuffer()).then((b) => ctx.decodeAudioData(b)).then((b) => { this.sons[n] = b; }).catch(() => {});
  }
  private joue(n: "press" | "hit" | "reached") {
    const b = this.sons[n];
    if (!b || !this.son) return;
    const s = this.son.createBufferSource();
    s.buffer = b; s.connect(this.son.destination); s.start();
  }

  // --- boucle ---
  private relance() { cancelAnimationFrame(this.raf); this.avant = performance.now(); this.raf = requestAnimationFrame(this.boucle); }
  private boucle = (t: number) => {
    if (this.mort) return;
    const dt = Math.min(100, Math.max(0, t - (this.avant || t)));
    this.avant = t;
    if (this.etat === "jeu") this.avance(dt);
    else if (this.etat === "attente") this.cligne(t);
    this.dessine();
    if (this.etat === "jeu" || this.etat === "attente") this.raf = requestAnimationFrame(this.boucle);
  };

  private avance(dt: number) {
    const d = this.d;
    if (d.saute) this.vole(dt);
    this.temps += dt;
    if (!this.ouvert) {
      // premier saut : le décor s'ouvre une fois le dinosaure retombé
      if (d.sauts) {
        this.intro += dt;
        d.x = Math.min(C.DINO_X, (this.intro / C.INTRO) * C.DINO_X);
        if (this.intro >= C.INTRO) { this.ouvert = true; this.temps = 0; d.x = C.DINO_X; }
      }
      this.animeDino(dt);
      return;
    }
    const v = this.vitesse, pas = Math.floor((v * dt) / MS);
    // sol : deux bandes de 600 qui se relaient, plates ou bosselées
    const a = this.sol.x[0] <= 0 ? 0 : 1, b = 1 - a;
    this.sol.x[a] -= pas;
    this.sol.x[b] = this.sol.x[a] + 600;
    if (this.sol.x[a] <= -600) {
      this.sol.x[a] += 1200;
      this.sol.x[b] = this.sol.x[a] - 600;
      this.sol.src[a] = Math.random() > 0.5 ? 600 : 0;
    }
    // nuages
    const dn = Math.ceil((C.CLOUD_SPEED / 1000) * dt * v);
    for (const n of this.nuages) n.x -= dn;
    const dernier = this.nuages[this.nuages.length - 1];
    if (!dernier || (this.nuages.length < C.MAX_CLOUDS && this.largeur - dernier.x > dernier.ecart && Math.random() < C.CLOUD_FREQ))
      this.nuages.push({ x: this.largeur, y: hasard(30, 71), ecart: hasard(100, 400) });
    this.nuages = this.nuages.filter((n) => n.x + 46 > 0);
    this.avanceNuit(dt);

    if (this.temps > C.CLEAR_TIME) this.avanceObstacles(dt);
    this.animeDino(dt);
    const touche = this.obstacles.find((o) => this.collision(o));
    if (touche) return this.perd(touche);

    this.distance += (v * dt) / MS;
    if (this.vitesse < C.MAX_SPEED) this.vitesse += C.ACCELERATION * (dt / MS);
    this.compte(dt);
  }

  private perd(o: Obstacle) {
    this.joue("hit");
    if (matchMedia("(pointer: coarse)").matches) navigator.vibrate?.(200);
    cancelAnimationFrame(this.raf);
    this.eclat.on = false;
    this.anime("perdu");
    if (this.score() > this.record) {
      this.record = this.score();
      try { localStorage.setItem(RECORD, String(this.record)); } catch {}
    }
    this.avant = performance.now();
    this.change("perdu", o.slug);
  }

  private avanceObstacles(dt: number) {
    for (const o of this.obstacles) {
      o.x -= Math.floor(((this.vitesse + o.decalage) * dt) / MS);
      if (!o.slug && (o.temps += dt) >= 1000 / 6) { o.image = 1 - o.image; o.temps = 0; }
    }
    this.obstacles = this.obstacles.filter((o) => o.x + o.w > 0);
    const der = this.obstacles[this.obstacles.length - 1];
    if (!der) this.ajoute();
    else if (!der.suivi && der.x + der.w + der.ecart < this.largeur) { der.suivi = true; this.ajoute(); }
  }
  private ajoute() {
    const v = this.vitesse;
    const ecart = (w: number, min: number) => { const m = Math.round(w * v + min * C.GAP); return hasard(m, Math.round(m * C.MAX_GAP)); };
    // un ptérodactyle une fois sur trois à grande vitesse, jamais plus de deux à la suite (règles de Chrome)
    if (v >= C.BIRD_MIN_SPEED && this.oiseaux < 2 && Math.random() < 1 / 3) {
      this.oiseaux++;
      const hauteurs = matchMedia("(pointer: coarse)").matches ? [100, 50] : [100, 75, 50];
      this.obstacles.push({ slug: null, img: null, x: this.largeur + 46, y: hauteurs[hasard(0, hauteurs.length - 1)], w: 46, h: 40, boites: B_OISEAU, ecart: ecart(46, C.BIRD_GAP), decalage: Math.random() > 0.5 ? C.BIRD_OFFSET : -C.BIRD_OFFSET, image: 0, temps: 0, suivi: false });
      return;
    }
    this.oiseaux = 0;
    if (!this.paquet.length) {
      this.paquet = [...this.cactus];
      for (let i = this.paquet.length - 1; i > 0; i--) { const j = hasard(0, i); [this.paquet[i], this.paquet[j]] = [this.paquet[j], this.paquet[i]]; }
    }
    // le premier du paquet dont l'image est arrivée
    const k = this.paquet.findIndex((c) => this.images.has(c.slug));
    if (k < 0) { this.paquet = []; return; }
    const [c] = this.paquet.splice(k, 1);
    const { img, boites } = this.images.get(c.slug)!;
    // écart calculé comme pour un cactus simple (25 au plus) : un projet large ne vide pas la piste
    this.obstacles.push({ slug: c.slug, img, x: this.largeur + c.w, y: C.SOL - c.h, w: c.w, h: c.h, boites, ecart: Math.round(c.w / 2) + ecart(25, C.MIN_GAP), decalage: 0, image: 0, temps: 0, suivi: false });
  }

  private collision(o: Obstacle) {
    const d = this.d;
    if (o.x > d.x + C.DINO_W_BAISSE) return false;
    for (const a of (d.baisse ? B_BAISSE : B_DEBOUT)[this.perso])
      for (const b of o.boites)
        if (croise([a[0] + d.x + 1, a[1] + d.y + 1, a[2], a[3]], [b[0] + o.x + 1, b[1] + o.y + 1, b[2] - 1, b[3]])) return true;
    return false;
  }

  // --- dinosaure ---
  private poseDino() { Object.assign(this.d, { y: C.SOL_DINO, v: 0, saute: false, baisse: false, chute: false }); this.anime("course"); }
  private anime(a: keyof typeof IMAGES) { this.d.anim = a; this.d.i = 0; this.d.t = 0; }
  private animeDino(dt: number) {
    const d = this.d, a = IMAGES[d.anim];
    if ((d.t += dt) >= a.ms) { d.i = (d.i + 1) % a.x.length; d.t = 0; }
  }
  private vole(dt: number) {
    const d = this.d, n = dt / MS;
    d.y += Math.round(d.v * (d.chute ? C.SPEED_DROP : 1) * n);
    d.v += C.GRAVITY * n;
    if (d.y < C.SOL_DINO - C.JUMP_LIMIT || d.chute) d.mini = true;
    if (d.y < C.JUMP_LIMIT || d.chute) this.lache();
    if (d.y > C.SOL_DINO) {
      const chute = d.chute;
      this.poseDino();
      d.sauts++;
      if (chute) this.baisse(true); // la flèche du bas est encore tenue : il se baisse en touchant le sol
    }
  }
  private cligne(t: number) {
    const d = this.d;
    d.i = t >= d.cligne && t < d.cligne + 330 ? 0 : 1;
    if (t >= d.cligne + 330) d.cligne = t + Math.random() * 7000;
  }

  // --- nuit et score ---
  private passeNuit(on: boolean) { if (this.nuit.on !== on) { this.nuit.on = on; this.rappels.nuit(on); } }
  private avanceNuit(dt: number) {
    const n = this.nuit, s = this.score();
    if (n.t > C.INVERT_FADE) { n.t = 0; this.passeNuit(false); }
    else if (n.t) n.t += dt;
    else if (s > 0 && s % C.INVERT_DISTANCE === 0) { n.t = dt || 1; this.passeNuit(true); }
    if (n.on && n.opacite === 0) {
      n.phase = (n.phase + 1) % PHASES.length;
      n.x = this.largeur - 50;
      n.etoiles = [0, 1].map((i) => ({ x: hasard((this.largeur / 2) * i, (this.largeur / 2) * (i + 1)), y: hasard(0, 70) }));
    }
    n.opacite = Math.min(1, Math.max(0, n.opacite + (n.on ? 0.035 : -0.035)));
    if (n.opacite) {
      n.x = n.x < -20 ? this.largeur : n.x - 0.25;
      for (const e of n.etoiles) e.x = e.x < -20 ? this.largeur : e.x - 0.3;
    }
  }
  private score() { return Math.round(Math.ceil(this.distance) * C.SCORE); }
  private compte(dt: number) {
    const e = this.eclat, s = this.score();
    if (!e.on) { if (s > 0 && s % 100 === 0 && s !== e.score) { this.eclat = { on: true, t: 0, n: 0, score: s }; this.joue("reached"); } }
    else if ((e.t += dt) > C.FLASH * 2) { e.t = 0; if (++e.n > 3) e.on = false; }
  }

  // --- dessin ---
  private pose([sx, sy]: readonly [number, number], dx: number, w: number, h: number, x: number, y: number, dy = 0) {
    this.ctx.drawImage(this.nuit.on ? this.noir : this.jour, sx + dx * 2, sy + dy * 2, w * 2, h * 2, x, y, w, h);
  }
  private chiffres(t: string, x: number) {
    [...t].forEach((c, i) => c !== " " && this.pose(S.TEXTE, 10 * (c === "H" ? 10 : c === "I" ? 11 : Number(c)), 10, 13, x + i * 11, 5));
  }
  private dessine() {
    const { ctx, d, nuit } = this, L = this.largeur;
    ctx.clearRect(0, 0, L, HAUTEUR);
    ctx.save();
    ctx.imageSmoothingEnabled = false; // la planche de Chrome reste en pixels nets
    if (!this.ouvert) {
      // avant la partie on ne voit que le dinosaure et un bout de sol ; puis le décor s'ouvre vers la droite
      ctx.beginPath();
      ctx.rect(0, 0, C.DINO_W + (L - C.DINO_W) * Math.min(1, this.intro / C.INTRO), HAUTEUR);
      ctx.clip();
    }
    if (nuit.opacite) {
      ctx.globalAlpha = nuit.opacite;
      nuit.etoiles.forEach((e, i) => this.pose(S.ETOILE, 0, 9, 9, Math.round(e.x), e.y, 9 * i));
      this.pose(S.LUNE, PHASES[nuit.phase], nuit.phase === 3 ? 40 : 20, 40, Math.round(nuit.x), 30);
      ctx.globalAlpha = 1;
    }
    for (const n of this.nuages) this.pose(S.NUAGE, 0, 46, 14, n.x, n.y);
    for (const i of [0, 1]) this.pose(S.HORIZON, this.sol.src[i], 600, 12, this.sol.x[i], 127);
    for (const o of this.obstacles) {
      if (!o.img) { this.pose(S.OISEAU, 46 * o.image, 46, 40, o.x, o.y); continue; }
      ctx.imageSmoothingEnabled = true; ctx.imageSmoothingQuality = "high"; // les projets, eux, restent des photos
      ctx.drawImage(o.img, o.x, o.y, o.w, o.h);
      ctx.imageSmoothingEnabled = false;
    }
    if (this.ouvert) {
      const e = this.eclat;
      const x = L - 66, n = String(e.on ? e.score : this.score()).padStart(5, "0");
      if (!e.on || e.t >= C.FLASH) this.chiffres(n, x);
      if (this.record) { ctx.globalAlpha = 0.8; this.chiffres(`HI ${String(this.record).padStart(5, "0")}`, x - 100); ctx.globalAlpha = 1; }
    }
    const a = IMAGES[d.anim];
    this.pose(S.DINO, a.x[d.i % a.x.length], d.anim === "baisse" ? C.DINO_W_BAISSE : C.DINO_W, C.DINO_H, Math.round(d.x), d.y);
    if (this.etat === "perdu") {
      this.pose(S.TEXTE, 0, 191, 11, Math.round(L / 2 - 95.5), Math.round((HAUTEUR - 25) / 3), 13);
      this.pose(S.REJOUER, 0, 36, 32, L / 2 - 18, HAUTEUR / 2);
    }
    ctx.restore();
  }
}
