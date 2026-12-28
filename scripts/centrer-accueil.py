"""Grandes photos de l'accueil : recoupe chaque photo pour que son point intéressant soit exactement au milieu.

Écrit centre.webp et plein-mini.webp (écran large), tel.webp et tel-mini.webp (téléphone) dans le dossier de chaque projet, et src/data/pleine-page.json :
la couleur des textes posés dessus (« clair » : blancs, sinon noirs).
Lancer depuis la racine : python3 scripts/centrer-accueil.py
"""
import json
from pathlib import Path
from PIL import Image, ImageFilter

RACINE = Path(__file__).resolve().parent.parent
# projet : photo, x et y du point à centrer (0 à 1)
POINTS = {
    "gorillachoc": ("04", .5, .54),
    "le-choix-de-malo": ("05", .57, .52),
    "abracadabra": ("02", .5, .36),
    "collection-d-objets-liturgiques": ("06", .5, .505),
    "cylinder-chair": ("05", .5, .61),
    "fish-eye": ("13", .44, .52),
    "ephemeride": ("09", .5, .5),
    "kai": ("30", .55, .5),
    "la-societe-de-jeux": ("18", .515, .51),
    "le-jeu-de-la-grenouille": ("v3-04", .5, .58),
    "porte-cle-jeton-de-caddie": ("plein", .5, .43),
    "ratp": ("v2-13", .5, .52),
    "les-mauvais-lundis": ("04", .49, .5),
    "robinet-chronometre": ("09", .52, .54),
    "cafetiere-au-beurre": ("ailette", .5, .5),
    "de-passager-a-equipier": ("01", .5, .53),
    "echappee": ("46", .385, .5),
    "ludilove": ("plein", .54, .42),
    "open-mind": ("10", .5, .5),
    "points-de-vue": ("plein", .5, .53),
    "montre-aiguilles-en-chaine": ("04", .52, .66),
    "kit-fables-de-la-fontaine": ("06", .47, .5),
    "quatre-pieds-par-terre": ("03", .5, .58),
    "pied-a-terre": ("06", .54, .5),
}
# au téléphone, l'image est en hauteur : une autre photo, verticale autant que possible
TELEPHONE = {
    "gorillachoc": ("06", .5, .55),
    "le-choix-de-malo": ("02", .5, .5),
    "abracadabra": ("02", .48, .4),
    "collection-d-objets-liturgiques": ("06", .5, .505),
    "cylinder-chair": ("01", .5, .5),
    "fish-eye": ("21", .5, .53),
    "ephemeride": ("09", .45, .5),
    "kai": ("20", .5, .5),
    "la-societe-de-jeux": ("18", .515, .51),
    "le-jeu-de-la-grenouille": ("v3-02", .5, .5),
    "porte-cle-jeton-de-caddie": ("08", .5, .5),
    "ratp": ("v2-13", .5, .53),
    "les-mauvais-lundis": ("01", .5, .5),
    "robinet-chronometre": ("09", .57, .54),
    "cafetiere-au-beurre": ("01", .5, .5),
    "de-passager-a-equipier": ("01", .475, .5),
    "echappee": ("25", .49, .5),
    "ludilove": ("plein", .53, .45),
    "open-mind": ("05", .5, .45),
    "points-de-vue": ("plein", .45, .5),
    "montre-aiguilles-en-chaine": ("07", .5, .5),
    "kit-fables-de-la-fontaine": ("05", .47, .5),
    "quatre-pieds-par-terre": ("01", .42, .55),
    "pied-a-terre": ("32", .5, .55),
}
# pour moins zoomer : le fond, quand il est uni ou flou, est prolongé sur les côtés jusqu'à ce rapport largeur / hauteur
# (« bord » étire le bord de la photo, « miroir » la retourne)
PROLONGE = {
    "collection-d-objets-liturgiques": (2.2, "bord"),
    "la-societe-de-jeux": (2, "bord"),
    "ludilove": (1.5, "bord"),
    "montre-aiguilles-en-chaine": (2.06, "bord"),
    "echappee": (1.9, "bord"),
    "ratp": (1.9, "bord"),
    "les-mauvais-lundis": (1.9, "bord"),
    "kai": (1.8, "bord"),
    "kit-fables-de-la-fontaine": (1.7, "bord"),
    "de-passager-a-equipier": (1.9, "miroir"),
}


def prolonge(im, x, rapport, mode):
    """Agrandit la photo sur les côtés, le point x au milieu."""
    w, h = im.size
    large = Image.new("RGB", (round(h * rapport), h))
    g = round(large.width / 2 - x * w)  # place de la photo ; ce qui dépasse est coupé
    if mode == "miroir":
        miroir = im.transpose(Image.Transpose.FLIP_LEFT_RIGHT)
        large.paste(miroir, (g - w, 0))
        large.paste(miroir, (g + w, 0))
        large.paste(im, (g, 0))
        return large
    b, fondu = max(8, w // 60), w // 16
    for bord, a, z in ((im.crop((0, 0, b, h)), 0, g + fondu), (im.crop((w - b, 0, w, h)), g + w - fondu, large.width)):
        if z - a > fondu:
            large.paste(bord.resize((1, h), Image.Resampling.BOX).filter(ImageFilter.GaussianBlur(h / 40)).resize((z - a, h)), (a, 0))
    masque = Image.new("L", (w, h), 255)
    for i in range(fondu):  # raccord progressif
        t = i / fondu
        v = round(255 * t * t * (3 - 2 * t))
        if g > 0:
            masque.paste(v, (i, 0, i + 1, h))
        if g + w < large.width:
            masque.paste(v, (w - 1 - i, 0, w - i, h))
    large.paste(im, (g, 0), masque)
    return large


def lum(p):
    c = [v / 255 / 12.92 if v <= 10 else ((v / 255 + .055) / 1.055) ** 2.4 for v in p]
    return .2126 * c[0] + .7152 * c[1] + .0722 * c[2]


sortie = {}
for slug, (photo, x, y) in POINTS.items():
    d = RACINE / "public/projects" / slug
    im = Image.open(d / f"{photo}.webp").convert("RGB")
    w, h = im.size
    dy = min(y, 1 - y) * h
    im = im.crop((0, round(y * h - dy), w, round(y * h + dy)))
    if slug in PROLONGE:
        im = prolonge(im, x, *PROLONGE[slug])
    else:
        dx = min(x, 1 - x) * w
        im = im.crop((round(x * w - dx), 0, round(x * w + dx), im.height))
    im.save(d / "centre.webp", quality=88, method=6)
    # la zone des textes, en haut à droite d'un écran large (1920 × 940) : textes blancs ou noirs, le plus lisible des deux
    w, h = im.size
    k = max(1920 / w, 940 / h)
    droite, haut = (w + 1920 / k) / 2, (h - 940 / k) / 2
    zone = im.crop((round(droite - 352 / k), round(haut), round(droite), round(haut + 220 / k))).resize((88, 55))
    ls = sorted(lum(p) for p in (zone.getpixel((i, j)) for i in range(88) for j in range(55)))
    blanc, noir = 1.05 / (ls[int(.9 * len(ls))] + .05), (ls[int(.1 * len(ls))] + .05) / .05
    sortie[slug] = {"image": "centre.webp", **({"clair": True} if blanc > noir else {})}
    print(f"{slug:34} {w}x{h} contraste blanc {blanc:4.1f} noir {noir:4.1f}")
    im.thumbnail((480, 480))
    im.save(d / "plein-mini.webp", quality=60)

    photo, x, y = TELEPHONE[slug]
    im = Image.open(d / f"{photo}.webp").convert("RGB")
    w, h = im.size
    dy = min(y, 1 - y) * h
    dx = min(min(x, 1 - x) * w, dy * .8)  # au plus large 4/5 : le reste ne se voit jamais
    if slug == "la-societe-de-jeux":  # fond blanc : prolongé en haut et en bas pour voir tout le livret
        dx = .33 * w
        haut = Image.new("RGB", (w, round(2 * dx * 1.5)), im.getpixel((2, 2)))
        haut.paste(im, (0, round(haut.height / 2 - y * h)))
        im, dy, y = haut, haut.height / 2, .5
        h = haut.height
    im = im.crop((round(x * w - dx), round(y * h - dy), round(x * w + dx), round(y * h + dy)))
    im.save(d / "tel.webp", quality=84, method=6)
    im.thumbnail((400, 400))
    im.save(d / "tel-mini.webp", quality=60)
(RACINE / "src/data/pleine-page.json").write_text(json.dumps(sortie, indent=2) + "\n", encoding="utf-8")
