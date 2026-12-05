"""Cadrage carré des couvertures (vue « cercle » de l'index).

Pour chaque couverture, trouve où est l'objet (pixels qui s'écartent de la couleur du fond, lue sur le bord)
et écrit sa position en % dans src/data/cadrage.json, utilisée comme object-position du carré recadré.
Relancer après avoir changé une couverture :  python scripts/cadrage-carre.py [--planche sortie.png]
"""
import json, sys
from pathlib import Path
import numpy as np
from PIL import Image

RACINE = Path(__file__).resolve().parent.parent
# réglés à l'œil quand le calcul se trompe (fond texturé, objet en deux morceaux) : position x % y %
RETOUCHES = {
    "robinet-chronometre": (65, 50),
    "cafetiere-au-beurre": (50, 40),
    "kai": (35, 50),
    "echappee": (40, 50),
}


def centre_objet(img: Image.Image) -> tuple[float, float]:
    a = np.asarray(img.convert("RGB").resize((200, round(200 * img.height / img.width))), dtype=float)
    bord = np.concatenate([a[0], a[-1], a[:, 0], a[:, -1]])
    fond = np.median(bord, axis=0)
    d = np.linalg.norm(a - fond, axis=2)
    seuil = max(25.0, np.percentile(np.linalg.norm(bord - fond, axis=1), 90) * 1.5)
    poids = np.where(d > seuil, d, 0.0)
    if poids.sum() < 1e-6:  # rien ne ressort du fond : on garde le milieu
        return 50.0, 50.0
    ys, xs = np.indices(d.shape)
    cx, cy = (poids * xs).sum() / poids.sum(), (poids * ys).sum() / poids.sum()
    h, w = d.shape
    # object-position : la part de l'excédent laissée à gauche/en haut, pour que (cx, cy) tombe au milieu du carré
    c = min(w, h)
    px = 50.0 if w == c else float(np.clip((cx - c / 2) / (w - c), 0, 1) * 100)
    py = 50.0 if h == c else float(np.clip((cy - c / 2) / (h - c), 0, 1) * 100)
    return round(px, 1), round(py, 1)


def main():
    projets = json.loads((RACINE / "src/data/projects.json").read_text(encoding="utf-8"))
    projets = projets if isinstance(projets, list) else list(projets.values())
    cadrage, vignettes = {}, []
    for p in projets:
        src = p["cover"].get("sm") or p["cover"]["src"]
        img = Image.open(RACINE / "public" / src.lstrip("/"))
        px, py = RETOUCHES.get(p["slug"]) or centre_objet(img)
        cadrage[p["slug"]] = f"{px}% {py}%"
        c = min(img.size)
        x0, y0 = round((img.width - c) * px / 100), round((img.height - c) * py / 100)
        vignettes.append(img.convert("RGB").crop((x0, y0, x0 + c, y0 + c)).resize((160, 160)))
    (RACINE / "src/data/cadrage.json").write_text(json.dumps(cadrage, indent=2, ensure_ascii=False), encoding="utf-8")
    if "--planche" in sys.argv:  # planche de contrôle de tous les carrés
        sortie = sys.argv[sys.argv.index("--planche") + 1]
        planche = Image.new("RGB", (8 * 170, -(-len(vignettes) // 8) * 170), "white")
        for i, v in enumerate(vignettes):
            planche.paste(v, ((i % 8) * 170 + 5, (i // 8) * 170 + 5))
        planche.save(sortie)
    print(json.dumps(cadrage, indent=1, ensure_ascii=False))


if __name__ == "__main__":
    main()
