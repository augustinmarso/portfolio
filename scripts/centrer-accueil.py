"""Grandes photos de l'accueil : recoupe chaque photo pour que son point intéressant soit exactement au milieu.

Écrit centre.webp et plein-mini.webp dans le dossier de chaque projet, et src/data/pleine-page.json :
la couleur des textes posés dessus (« clair » : blancs, sinon noirs) et, au besoin, le cadrage au téléphone.
Lancer depuis la racine : python3 scripts/centrer-accueil.py
"""
import json
from pathlib import Path
from PIL import Image

RACINE = Path(__file__).resolve().parent.parent
# projet : photo, x et y du point à centrer (0 à 1)
POINTS = {
    "gorillachoc": ("04", .46, .57),
    "le-choix-de-malo": ("05", .63, .52),
    "abracadabra": ("02", .48, .35),
    "collection-d-objets-liturgiques": ("06", .5, .505),
    "cylinder-chair": ("05", .5, .61),
    "fish-eye": ("13", .44, .52),
    "ephemeride": ("09", .47, .5),
    "kai": ("30", .55, .48),
    "la-societe-de-jeux": ("18", .515, .46),
    "le-jeu-de-la-grenouille": ("v3-04", .5, .62),
    "porte-cle-jeton-de-caddie": ("plein", .55, .4),
    "ratp": ("v2-13", .5, .53),
    "les-mauvais-lundis": ("04", .49, .525),
    "robinet-chronometre": ("09", .55, .54),
    "cafetiere-au-beurre": ("ailette", .47, .5),
    "de-passager-a-equipier": ("01", .5, .53),
    "echappee": ("46", .4, .46),
    "ludilove": ("plein", .52, .4),
    "open-mind": ("10", .5, .5),
    "points-de-vue": ("plein", .5, .53),
    "montre-aiguilles-en-chaine": ("04", .52, .64),
    "kit-fables-de-la-fontaine": ("06", .5, .48),
    "quatre-pieds-par-terre": ("03", .5, .58),
    "pied-a-terre": ("06", .54, .5),
}
# au téléphone, l'image est en hauteur : quand le sujet est large, ce qu'on en garde
TELEPHONE = {"cylinder-chair": "10%", "points-de-vue": "10%"}
# fond noir uni : prolongé sur les côtés, pour garder l'objet entier sur un écran large
PROLONGE = {"collection-d-objets-liturgiques": 2.2}


def lum(p):
    c = [v / 255 / 12.92 if v <= 10 else ((v / 255 + .055) / 1.055) ** 2.4 for v in p]
    return .2126 * c[0] + .7152 * c[1] + .0722 * c[2]


sortie = {}
for slug, (photo, x, y) in POINTS.items():
    d = RACINE / "public/projects" / slug
    im = Image.open(d / f"{photo}.webp").convert("RGB")
    w, h = im.size
    dx, dy = min(x, 1 - x) * w, min(y, 1 - y) * h
    im = im.crop((round(x * w - dx), round(y * h - dy), round(x * w + dx), round(y * h + dy)))
    if slug in PROLONGE:
        large = Image.new("RGB", (round(im.height * PROLONGE[slug]), im.height), im.getpixel((0, 0)))
        large.paste(im, ((large.width - im.width) // 2, 0))
        im = large
    im.save(d / "centre.webp", quality=88, method=6)
    # la zone des textes, en haut à droite d'un écran large (1920 × 940) : textes blancs ou noirs, le plus lisible des deux
    w, h = im.size
    k = max(1920 / w, 940 / h)
    droite, haut = (w + 1920 / k) / 2, (h - 940 / k) / 2
    zone = im.crop((round(droite - 352 / k), round(haut), round(droite), round(haut + 220 / k))).resize((88, 55))
    ls = sorted(lum(p) for p in (zone.getpixel((i, j)) for i in range(88) for j in range(55)))
    blanc, noir = 1.05 / (ls[int(.9 * len(ls))] + .05), (ls[int(.1 * len(ls))] + .05) / .05
    sortie[slug] = {"image": "centre.webp", **({"clair": True} if blanc > noir else {}), **({"telephone": TELEPHONE[slug]} if slug in TELEPHONE else {})}
    print(f"{slug:34} {w}x{h} contraste blanc {blanc:4.1f} noir {noir:4.1f}")
    im.thumbnail((480, 480))
    im.save(d / "plein-mini.webp", quality=60)
(RACINE / "src/data/pleine-page.json").write_text(json.dumps(sortie, indent=2) + "\n", encoding="utf-8")
