# Suivi des points d'accroche sur la boucle vidéo de l'arbre (OpenCV, Lucas-Kanade pyramidal).
# Entrée : la boucle à 24 i/s, mêmes images que la vidéo servie. Sortie : JSON des trajectoires.
# usage : python scripts/arbre-suivi.py boucle-24.mp4 src/data/arbre.json
# boucle-24 : vidéo Pexels 6962517, images 1504 à 1666 à 30 i/s en aller-retour, puis fps=24 (mêmes images que public/arbre/arbre.mp4)
import sys, json, cv2, numpy as np

cap = cv2.VideoCapture(sys.argv[1])
frames = []
while True:
    ok, f = cap.read()
    if not ok: break
    frames.append(cv2.cvtColor(f, cv2.COLOR_BGR2GRAY))
n = len(frames); H, W = frames[0].shape
print("images", n, W, H)

# candidats : coins (fourches, bourgeons, bouts de rameaux) sur du bois sombre, pas dans le ciel
dark = (cv2.GaussianBlur(frames[0], (5, 5), 0) < 140).astype(np.uint8) * 255
pts0 = cv2.goodFeaturesToTrack(frames[0], maxCorners=4000, qualityLevel=0.005, minDistance=6, mask=dark)
p = pts0.reshape(-1, 2).astype(np.float32)
print("candidats", len(p))

lk = dict(winSize=(25, 25), maxLevel=4, criteria=(cv2.TERM_CRITERIA_EPS | cv2.TERM_CRITERIA_COUNT, 40, 0.01))
tracks = np.zeros((n + 1, len(p), 2), np.float32)
tracks[0] = p
good = np.ones(len(p), bool)
for i in range(n):
    a, b = frames[i], frames[(i + 1) % n]  # la dernière étape revient sur l'image 0 : fermeture de la boucle
    cur = tracks[i].reshape(-1, 1, 2)
    nxt, st, _ = cv2.calcOpticalFlowPyrLK(a, b, cur, None, **lk)
    back, st2, _ = cv2.calcOpticalFlowPyrLK(b, a, nxt, None, **lk)
    fb = np.linalg.norm(back.reshape(-1, 2) - tracks[i], axis=1)
    good &= (st.ravel() == 1) & (st2.ravel() == 1) & (fb < 0.35)
    tracks[i + 1] = nxt.reshape(-1, 2)

closure = np.linalg.norm(tracks[n] - tracks[0], axis=1)
good &= closure < 1.5
# pas de sauts : un rameau au vent ne se téléporte pas
step = np.linalg.norm(np.diff(tracks, axis=0), axis=2).max(axis=0)
good &= step < 6
print("fiables", good.sum(), "fermeture médiane %.2f px" % np.median(closure[good]))

# l'erreur de fermeture est répartie sur la boucle pour qu'elle reparte exactement du même point
t = tracks[:, good]
err = t[n] - t[0]
t = t[:n] - (np.arange(n)[:, None, None] / n) * err[None]
# léger lissage temporel circulaire (bruit sous-pixel)
t = (np.roll(t, 1, 0) + 2 * t + np.roll(t, -1, 0)) / 4

# choix des accroches : un point doit laisser la place d'une vignette pendue dessous,
# et les vignettes (centre ≈ accroche + fil + demi-vignette) doivent se répartir sans s'empiler
xs, ys = t[..., 0] / W, t[..., 1] / H
mx, my = xs.mean(0), ys.mean(0)
amp = np.hypot(xs.max(0) - xs.min(0), (ys.max(0) - ys.min(0)) * H / W)
# 0,11 à 0,89 : tout tient sur un écran 16:10 sans glisser
ok = (mx > 0.11) & (mx < 0.89) & (my > 0.12) & (my < 0.75)
idx = np.where(ok)[0]
rng = np.random.default_rng(7)
rng.shuffle(idx)
chosen = []
cx, cy = mx, (my + 0.07) * H / W  # centre approximatif de la vignette pendue dessous, en unités de largeur
for r in (0.2, 0.16, 0.13, 0.11, 0.095, 0.08, 0.07):
    for k in idx:
        if k in chosen: continue
        if all(np.hypot(cx[k] - cx[j], cy[k] - cy[j]) >= r for j in chosen):
            chosen.append(k)
    if len(chosen) >= 44: break
chosen = chosen[:44]
print("accroches", len(chosen), "amplitude médiane %.1f px" % (np.median(amp[chosen]) * W))

out = {
    "fps": 24, "frames": n, "w": W, "h": H,
    # par accroche : x0, y0 en 1/10000 de la largeur/hauteur, puis les écarts à (x0, y0) image par image
    # en 1/10000, alternés x, y
    "anchors": [],
}
for k in chosen:
    x = np.round(xs[:, k] * 10000).astype(int); y = np.round(ys[:, k] * 10000).astype(int)
    d = np.empty(2 * n, int); d[0::2] = x - x[0]; d[1::2] = y - y[0]
    out["anchors"].append([int(x[0]), int(y[0])] + d.tolist())
json.dump(out, open(sys.argv[2], "w"), separators=(",", ":"))

# contrôle visuel : les accroches dessinées sur la première image
vis = cv2.cvtColor(frames[0], cv2.COLOR_GRAY2BGR)
for i, k in enumerate(chosen):
    cv2.circle(vis, (int(t[0, k, 0]), int(t[0, k, 1])), 5, (60, 27, 255), -1)
    cv2.putText(vis, str(i), (int(t[0, k, 0]) + 6, int(t[0, k, 1]) - 4), 0, 0.5, (60, 27, 255), 1)
cv2.imwrite(sys.argv[2].replace(".json", "-controle.png"), vis)
