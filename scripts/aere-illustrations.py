"""Illustrations aérées : recadre chaque dessin ou illustration sur fond uni et l'entoure de beaucoup de fond.

Retenues : dessins faits à la main (légende : croquis, dessin à la main, storyboard, carnet), dont le
bord est uni (les photos et rendus pleine page sont laissés tels quels). Le petit titre de mise en page en
haut (ex. « 2. UNE GRAMMAIRE VISUELLE ») est retiré : le texte va dans la page, pas dans l'image.
Les couvertures et images de survol ne sont pas touchées (le cadrage carré de l'index en dépend).

  python scripts/aere-illustrations.py --essai planche.png   # rien n'est écrit, planche avant/après
  python scripts/aere-illustrations.py                       # réécrit les images, leurs -sm et projects.json
Ne repasse pas une image déjà aérée (sa marge est déjà assez grande).
"""
import json, re, sys
from pathlib import Path
import numpy as np
from PIL import Image

RACINE = Path(__file__).resolve().parent.parent
MOTS = re.compile(r"croquis|dessins? à la main|dessins? au crayon|storyboard|carnet", re.I)  # dessins faits à la main
MARGE = 0.28      # marge de chaque côté, en part du plus grand côté du dessin
EXCLUS = {"de-passager-a-equipier", "points-de-vue"}   # Bénéteau et Granville Terre et Mer : laissés tels quels
LARGEUR = 2000


def analyse(img):
    """Fond, cadre du dessin (x0, y0, x1, y1) sans le petit titre du haut, ou None si le bord n'est pas uni."""
    a = np.asarray(img.convert("RGB"), dtype=np.int16)
    h, w, _ = a.shape
    b = max(4, round(min(h, w) * 0.015))
    bord = np.concatenate([a[:b].reshape(-1, 3), a[-b:].reshape(-1, 3), a[:, :b].reshape(-1, 3), a[:, -b:].reshape(-1, 3)])
    fond = np.median(bord, axis=0)
    if fond.mean() < 200:
        return None  # fond sombre : pas un dessin sur papier
    if (np.abs(bord - fond).max(axis=1) > 30).mean() > 0.02:
        return None  # photo ou rendu jusqu'au bord
    m = np.abs(a - fond).max(axis=2) > 40
    lignes = m.sum(axis=1) > max(2, w * 0.002)
    ys = np.flatnonzero(lignes)
    if ys.size == 0:
        return None
    # bandes de contenu séparées par des vides ; la première, fine et tout en haut, est un titre de mise en page
    coupes = np.flatnonzero(np.diff(ys) > h * 0.025)
    bandes = np.split(ys, coupes + 1)
    if len(bandes) > 1 and bandes[0][-1] - bandes[0][0] < h * 0.035 and bandes[0][0] < h * 0.12:
        m[: bandes[1][0]] = False
    ys, xs = np.flatnonzero(m.sum(axis=1) > max(2, w * 0.002)), np.flatnonzero(m.sum(axis=0) > max(2, h * 0.002))
    return tuple(int(v) for v in fond), (xs[0], ys[0], xs[-1] + 1, ys[-1] + 1)


def aere(img, fond, cadre):
    x0, y0, x1, y1 = cadre
    d = img.convert("RGB").crop(cadre)
    m = round(max(x1 - x0, y1 - y0) * MARGE)
    toile = Image.new("RGB", (d.width + 2 * m, d.height + 2 * m), fond)
    toile.paste(d, (m, m))
    if toile.width <= LARGEUR:
        return toile  # pas d'agrandissement : le dessin resterait flou
    return toile.resize((LARGEUR, round(toile.height * LARGEUR / toile.width)), Image.LANCZOS)


def main():
    essai = sys.argv[sys.argv.index("--essai") + 1] if "--essai" in sys.argv else None
    pj = RACINE / "src/data/projects.json"
    brut = pj.read_text(encoding="utf-8")
    projets = json.loads(brut)
    paires = []
    for p in projets:
        if p["slug"] in EXCLUS:
            continue
        tf = RACINE / f"src/data/texts/{p['slug']}.json"
        if not tf.exists():
            continue
        legendes = json.loads(tf.read_text(encoding="utf-8")).get("captions", [])
        gardees = {p.get("cover", {}).get("src"), p.get("hover", {}).get("src")}
        for i, im in enumerate(p["images"]):
            # les planches de mise en page (titre, paragraphes) gardent leur composition
            if i >= len(legendes) or not MOTS.search(legendes[i]) or "mise en page" in legendes[i] or im["src"] in gardees or "/croquis-" in im["src"]:  # feuilles A4 déjà composées à la main
                continue
            f = RACINE / "public" / im["src"].lstrip("/")
            img = Image.open(f)
            r = analyse(img)
            if not r:
                continue
            fond, (x0, y0, x1, y1) = r
            cote = max(x1 - x0, y1 - y0)
            marges = min(x0, y0, img.width - x1, img.height - y1)
            if marges >= cote * MARGE * 0.8:
                continue  # déjà aérée
            neuf = aere(img, fond, (x0, y0, x1, y1))
            print(p["slug"], i + 1, im["src"].rsplit("/", 1)[1], f"{img.width}x{img.height} -> {neuf.width}x{neuf.height}")
            if essai:
                paires.append((img.convert("RGB"), neuf))
                continue
            neuf.save(f, "WEBP", quality=82)
            if im.get("sm"):
                neuf.resize((1000, round(neuf.height * 1000 / neuf.width)), Image.LANCZOS).save(
                    RACINE / "public" / im["sm"].lstrip("/"), "WEBP", quality=78)
            im["width"], im["height"] = neuf.width, neuf.height
    if essai:
        W = 420
        tuiles = []
        for av, ap in paires:
            t = Image.new("RGB", (2 * W + 30, W), (200, 200, 200))
            for k, x in enumerate((av, ap)):
                x = x.copy(); x.thumbnail((W, W)); t.paste(x, (k * (W + 30), 0))
            tuiles.append(t)
        if tuiles:
            col = 3
            pl = Image.new("RGB", (col * (2 * W + 60), -(-len(tuiles) // col) * (W + 30)), (120, 120, 120))
            for k, t in enumerate(tuiles):
                pl.paste(t, ((k % col) * (2 * W + 60), (k // col) * (W + 30)))
            pl.save(essai)
        return
    fin = "\n" if brut.endswith("\n") else ""
    pj.write_text(json.dumps(projets, ensure_ascii=False, indent=2) + fin, encoding="utf-8", newline="")


if __name__ == "__main__":
    main()
