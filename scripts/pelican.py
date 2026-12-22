"""Dessine le pélican du jeu dans la planche de Chrome : python scripts/pelican.py (seules les cases du personnage sont refaites)
Un caractère = un bloc de 4 px, comme le dinosaure d'origine. # gris, o blanc (œil, plis), . vide."""
from PIL import Image

CORPS = """
...........####.......
.........########.....
........###OO####.....
..........#OO#########
..........####oooooooo
..........###########.
.........############.
.........##.########..
.........##..######...
........###...###.....
#......####...........
##...#######..........
#############.........
##oooooo#####.........
.#######o####.........
..######o###..........
...oooo####...........
....######............
""".strip("\n").split("\n")
DEBOUT = [".....#...#............", ".....#...#............", ".....#...#............", ".....###.###.........."]
PAS_1 = [".....#...#............", ".....#...###..........", ".....#................", ".....###.............."]
PAS_2 = [".....#...#............", ".....###.#............", ".........#............", ".........###.........."]
BAISSE = """
................#####........
...............#######.......
..............###OO##########
#...#######..####OOoooooooooo
#################.##########.
###oooooo#######..#########..
.########o#####....#######...
..#######o###.......####.....
....########.................
""".strip("\n").split("\n")
B_PAS_1 = [".....#...#...................", ".....#...###.................", ".....###....................."]
B_PAS_2 = [".....#...#...................", ".....###.#...................", ".........###................."]

OEIL = {"ouvert": ("o#", "##"), "ferme": ("##", "##"), "choc": ("oo", "oo")}

def pose(lignes, oeil):
    # l'œil occupe les deux lignes « OO »
    n, r = 0, []
    for l in lignes:
        if "OO" in l: l = l.replace("OO", OEIL[oeil][n]); n += 1
        r.append(l)
    return r

def pose_dans(im, x0, lignes, largeur):
    gris, clair, blanc = (83, 83, 83, 255), (247, 247, 247, 255), (255, 255, 255, 255)
    im.paste((0, 0, 0, 0), (x0, 2, x0 + largeur, 96))
    y0 = 92 - 4 * len(lignes)
    cases = [(x, y, c) for y, l in enumerate(lignes) for x, c in enumerate(l) if c != "."]
    def bloc(x, y, c, m=0):
        b = (max(x0, x0 + 4 * x - m), max(2, y0 + 4 * y - m), min(x0 + largeur, x0 + 4 * x + 4 + m), y0 + 4 * y + 4 + m)
        im.paste(c, b)
    for x, y, _ in cases: bloc(x, y, clair, 4)  # le liseré clair de Chrome
    for x, y, c in cases: bloc(x, y, gris if c == "#" else blanc)

PLANCHE = "public/dino/planche.png"
im = Image.open(PLANCHE).convert("RGBA")
X = 1678
for i, (l, o) in enumerate([(CORPS + DEBOUT, "ouvert"), (CORPS + DEBOUT, "ferme"), (CORPS + PAS_1, "ouvert"), (CORPS + PAS_2, "ouvert"), (CORPS + DEBOUT, "choc"), (CORPS + DEBOUT, "choc")]):
    pose_dans(im, X + 88 * i, pose(l, o), 88)
for i, p in enumerate((B_PAS_1, B_PAS_2)):
    pose_dans(im, X + 528 + 118 * i, pose(BAISSE + p, "ouvert"), 118)
im.save(PLANCHE, optimize=True)
