# Neon harbour: the ship-to-shore crane, cars, vans, scaffolding, vending machines.
# blender --background --factory-startup --python tools/blender/props/ships_neon.py [-- name]
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from shipkit import *; from shipkit import _strip
def crane():
    """Legs on the quay at x 0 and 17, boom over the water toward -x, rail level at 0."""
    m = Machine('crane'); OR, WH, YEL, ST = (.62, .17, .03), (.52, .52, .5), (.68, .47, .04), (.3, .31, .32)
    for x in (0, 17):
        for y in (-8, 8):
            girder(m, (x, y, 2.6), (x, y, 42), 1.45, 1.45, OR, up=(1, 0, 0), n=16, flange=9.5)
            # bogie: equaliser beam, two trucks, wheels, buffer
            m.t(box(1.7, 5.2, 1.1, .12, 2), 'paintrust', OR, at=(x, y, 2.35), scale=1.5); m.t(cyl(.5, 2, 16, .04), 'steel', ST, m=T(x - 1, y, 2.2) @ Rot(y=pi / 2))
            for dy in (-1.6, 1.6):
                m.t(prism([(-1.25, .55), (1.25, .55), (1.25, 1.2), (.5, 1.75), (-.5, 1.75), (-1.25, 1.2)], 1.05, .05, 1), 'paintrust', OR, at=(x, y + dy, 0))
                for w in (-.65, .65):
                    m.t(cyl(.46, .24, 18, .03), 'steel', ST, m=T(x - .12, y + dy + w, .5) @ Rot(y=pi / 2)); m.t(cyl(.54, .06, 18, 0), 'steel', ST, m=T(x - .18, y + dy + w, .5) @ Rot(y=pi / 2)); [m.t(cyl(.16, .1, 8, .01), 'steel', (.12, .12, .12), m=T(x + s * .58 - .05, y + dy + w, .55) @ Rot(y=pi / 2)) for s in (-1, 1)]
                m.t(box(.55, .7, .5, .06), 'plain', (.1, .22, .34), at=(x + .8, y + dy, .95))
            s = 1 if y > 0 else -1; m.t(cyl(.22, .5, 12, .06), 'plain', (.03, .03, .03), m=T(x, y + s * 2.9, 1.1) @ Rot(x=-s * pi / 2)); m.t(box(.5, .3, .6, .05), 'plain', YEL, at=(x, y + s * 2.75, 1.1)); lamp(m, (x, y + s * 2.4, 3.1), .16, (1, .5, .05)); m.t(cyl(.17, .1, 10, 0), 'steel', ST, at=(x, y + s * 2.4, 2.88))
        # hazard paint on the foot of the legs
        for y in (-8, 8):
            for k in range(6): m.t(facing(_strip([[(a * .745, b * .745, z) for a, b in ((-1, -1), (1, -1), (1, 1), (-1, 1), (-1, -1))] for z in (3.2 + k * .4, 3.6 + k * .4)], False, lambda i, j: (i, j)), lambda c: (c.x, c.y, 0)), 'plain', YEL if k % 2 else (.03, .03, .03), at=(x, y, 0), wear=1)
    for y in (-8, 8): girder(m, (.7, y, 14), (16.3, y, 14), 1.2, 1.5, OR); girder(m, (.7, y, 41), (16.3, y, 41), 1.2, 1.5, OR); [m.t(poly_tube([a, b], .42, 12), 'paintrust', OR, scale=2.5) for a, b in (((.6, y, 15), (16.4, y, 40)), ((16.4, y, 15), (8.9, y, 27)))]; [m.t(cyl(.85, .16, 14, .02), 'paintrust', OR, m=T(*c) @ Rot(x=pi / 2) @ T(0, 0, -.08)) for c in ((1, y - .5, 15.4), (16, y - .5, 39.6), (8.6, y - .5, 27.3), (16, y - .5, 15.4))]
    for x in (0, 17): girder(m, (x, -7.3, 41.3), (x, 7.3, 41.3), 1.2, 1.6, OR); girder(m, (x, -7.3, 3.9), (x, 7.3, 3.9), 1.0, 1.3, OR) if x else None; [m.t(poly_tube([(x, s * 7.4, 15), (x, 0, 40.4)], .34, 10), 'paintrust', OR, scale=2.5) for s in (-1, 1)] if x else None
    # boom: twin plate girders with cross ties, rails, walkway, hinge
    for y in (-2.2, 2.2):
        for a, b in ((-45, 1.2), (1.8, 29)): girder(m, (a, y, 43.5), (b, y, 43.5), .85, 1.95, OR, flange=6)
        m.t(box(74, .12, .16, 0), 'steel', ST, at=(-8, y * .82, 42.62)); m.t(cyl(.7, 1.3, 16, .05), 'steel', ST, m=T(1.5, y - .65, 44.1) @ Rot(x=-pi / 2))
    for i in range(20): x = -44.4 + i * 3.8; m.t(poly_tube([(x, -1.8, 44.1), (x, 1.8, 44.1)], .2, 7), 'paintrust', OR); i < 19 and m.t(poly_tube([(x, -1.8 if i % 2 else 1.8, 44.1), (x + 3.8, 1.8 if i % 2 else -1.8, 44.1)], .11, 5), 'paintrust', OR)
    walkway(m, (28.5, -3.3, 44.3), (-44.5, -3.3, 44.3), .95, rails=(1, 0), rt=YEL, step=2.6); [m.t(poly_tube([(x, -2.6, 43.4), (x, -3.8, 44.2)], .08, 4), 'paintrust', OR) for x in range(-43, 28, 5)]
    m.t(box(.5, 5.4, 1.6, .08), 'plain', YEL, at=(-45.1, 0, 43.4)); [m.t(cyl(.7, .3, 16, .03), 'steel', ST, m=T(-44, y, 44.9) @ Rot(x=pi / 2)) for y in (-.8, .8)]; lamp(m, (-44.6, 0, 45.4), .3, (1, .07, .04), .94)
    # A-frame and stays
    for y in (-2.2, 2.2):
        t = (2, y * .6, 64); girder(m, (2, y, 44.4), t, .95, .95, OR, up=(1, 0, 0)); girder(m, (17, y, 44.4), (2.4, y * .6, 63.4), .7, .7, OR, up=(0, 1, 0))
        for b in ((-42, y, 44.6), (-22, y, 44.6)): d = (Vector(b) - Vector(t)); [m.t(poly_tube([Vector(t) + Vector((0, q, 0)), Vector(b) + Vector((0, q, 0))], .075, 5), 'steel', (.2, .2, .2)) for q in (-.16, .16)]; m.t(box(1.1, .5, .8, .05), 'paintrust', OR, at=(b[0], y, 44.7)); m.t(box(.7, .6, .7, .05), 'paintrust', OR, at=Vector(t) + d * .5)
        m.t(poly_tube([t, (28, y, 44.6)], .13, 6), 'steel', (.2, .2, .2)); m.t(cyl(.75, .3, 16, .03), 'steel', ST, m=T(2, y * .6 - .15, 64.6) @ Rot(x=-pi / 2))
    for z in (50, 57, 63.4): k = 1 - .4 * (z - 44) / 20; m.t(poly_tube([(2, -2.2 * k, z), (2, 2.2 * k, z)], .24, 7), 'paintrust', OR)
    m.t(box(2.4, 4, .14, 0), 'steel', ST, at=(2, 0, 64.1)); rail(m, [(3.1, -1.9, 64.2), (.9, -1.9, 64.2), (.9, 1.9, 64.2), (3.1, 1.9, 64.2), (3.1, -1.9, 64.2)], 1, 1.2, YEL); lamp(m, (2, 0, 65.05), .28, (1, .07, .04), .94)
    # machinery house: ribbed walls, louvres, doors, roof units, winch ropes to the trolley
    hx, hw, hd, z = 20, 9, 6, 44.7; m.p(plate(rrect(hw + 1.6, hd + 1.6, .2, 1), 0), (.3, .32, .3), m=T(hx, 0, z - .05)); m.t(box(hw + 1.6, hd + 1.6, .3, .04), 'paintrust', OR, at=(hx, 0, z - .22)); m.p(walls(rrect(hw, hd, .18, 2), 0, 4.2, .1, top=.99), WH, m=T(hx, 0, z)); m.p(plate(rrect(hw + .5, hd + .5, .3, 2), z + 4.3, 'deck'), (.4, .4, .39), m=T(hx, 0, 0)); m.t(poly_tube([(a + hx, b, z + 4.24) for a, b in rrect(hw + .5, hd + .5, .3, 2)], .12, 5), 'plain', WH)
    for s, d in ((-1, '-y'), (1, 'y')):
        M = face(hx, s * (hd / 2 + .03), z, d); [m.p(panel(1.7, 1.7, 'louvre'), (.42, .42, .4), m=M @ T(u, 0, 2.4)) for u in (-3.2, -1.1)]; m.p(panel(1, 2.1, 'door'), (.42, .42, .4), m=M @ T(1.2, 0, 1.1)); window(m, M @ T(3, 0, 2.2), 1.4, 1, lit=True); lamp(m, M @ Vector((1.2, -.2, 2.5)), .14); m.t(letters('K-04', 1.2, cut=0), 'plain', (.6, .17, .03), m=M @ T(2.7, -.02, 3.55) @ S(.8, 1, .7), wear=0)
    m.p(panel(4.2, 2.8, 'grille'), (.4, .4, .38), m=face(hx + hw / 2 + .03, 0, z + 2.1, 'x')); [m.t(box(1.8, 1.6, 1.1, .1, 2), 'plain', WH, at=(hx + q, 0, z + 4.85)) or m.p(sheet([[(hx + q - .7, -.7, z + 5.42), (hx + q + .7, -.7, z + 5.42)], [(hx + q - .7, .7, z + 5.42), (hx + q + .7, .7, z + 5.42)]], lambda a, b: suv('fan', a, b), UP), WH) for q in (-2.4, 1.8)]; rail(m, [(a + hx, b, z) for a, b in ((-5.2, -3.7), (5.2, -3.7), (5.2, 3.7), (-5.2, 3.7))], 1.05, 1.7, YEL)
    # trolley with ropes, cab and spreader
    tx = -14; m.t(box(5.6, 4.6, .7, .08), 'paintrust', (.62, .43, .05), at=(tx, 0, 42.1), scale=1.5); [m.t(cyl(.32, .22, 14, .03), 'steel', ST, m=T(tx + a, b * 1.78, 42.62) @ Rot(x=pi / 2)) for a in (-2.2, 2.2) for b in (-1, 1)]; [m.t(cyl(.42, .5, 14, .03), 'steel', ST, m=T(tx + a, b, 42.65) @ Rot(x=pi / 2)) for a in (-1.4, 1.4) for b in (-.9, .9)]
    cx, cy, cz = tx - .4, 3.9, 40.3; o = [(-1.2, -1.2), (1.35, -1.2), (1.35, 1.2), (-1.2, 1.2), (-1.2, -1.2)]; m.t(box(2.8, 2.6, .18, .04), 'plain', WH, at=(cx, cy, cz + 2.55)); m.t(box(2.6, 2.4, .7, .06), 'plain', WH, at=(cx, cy, cz + .1)); m.t(box(2.44, 2.24, 2.1, .03), 'plain', (.02, .035, .04), at=(cx, cy, cz + 1.45), rough=.12, wear=0); [m.t(box(.12, .12, 2.2, 0), 'plain', WH, at=(cx + a, cy + b, cz + 1.4)) for a in (-1.24, 0, 1.24) for b in (-1.14, 1.14)]; m.t(box(.6, .5, 1.4, .1, 2), 'plain', (.05, .05, .06), at=(cx + .3, cy, cz + 1)); m.t(box(.4, .8, 1.6, .05), 'paintrust', OR, at=(cx, cy - .6, cz + 3.1)); lamp(m, (cx, cy, cz + 2.3), .2, (1, .85, .6))
    for a in (-1.3, 1.3):
        for b in (-.9, .9): m.t(poly_tube([(tx + a, b, 42.5), (tx + a * .8, b * .95, 26.1)], .035, 4), 'steel', (.12, .12, .12), wear=0)
    m.t(box(2.6, 2.2, .55, .08), 'plain', YEL, at=(tx, 0, 25.7)); [m.t(cyl(.42, .16, 14, .02), 'steel', ST, m=T(tx + a, b - .08, 26.15) @ Rot(x=-pi / 2)) for a in (-1, 1) for b in (-.9, .9)]; m.t(box(1.5, 6.9, .5, .06), 'plain', YEL, at=(tx, 0, 24.9)); [m.t(box(2.44, .38, .42, .05), 'plain', YEL, at=(tx, s * 3.35, 24.7)) for s in (-1, 1)]; [m.t(box(.18, .06, .55, .02), 'steel', ST, m=T(tx + a, s * 3.5, 24.4) @ Rot(x=s * .3)) for a in (-1.1, 1.1) for s in (-1, 1)]; [m.t(poly_tube([(tx + a, s * 3.2, 24.8), (tx, s * .7, 25.4)], .1, 5), 'plain', YEL) for a in (-1, 1) for s in (-1, 1)]
    m.t(poly_tube([(tx + .3, .3, 42), (tx + .5, .4, 33), (tx + .2, .3, 26)], .06, 5), 'plain', (.02, .02, .02))
    # stairs up the landside leg, festoon cables, flood lights
    zs = [3 + i * 4.9 for i in range(9)]
    for i, (a, b) in enumerate(zip(zs, zs[1:])): y0, y1 = (5.9, 1.9) if i % 2 else (1.9, 5.9); walkway(m, (18.6, y0, a), (18.6, y1, b), .8, rt=YEL, step=2.4); m.t(box(1.7, 1.1, .1, 0), 'steel', ST, at=(18.4, y1 + (.5 if y1 > 4 else -.5), b)); m.t(poly_tube([(17.6, y1, b - .1), (19, y1, b - .1)], .08, 4), 'paintrust', OR)
    for i in range(10): x = -40 + i * 4.2; m.t(poly_tube([(x + 4.2 * k / 6, 2.95, 42.9 - 1.5 * math.sin(pi * k / 6)) for k in range(7)], .07, 5), 'plain', (.02, .02, .02))
    for x in (-30, -20, -6, 6): m.t(box(.7, .35, .5, .05), 'plain', (.15, .15, .15), m=T(x, 2.75, 42.2) @ Rot(x=.5)); m.t(box(.6, .04, .4, 0), 'plain', (1, .86, .62), m=T(x, 2.75, 42.2) @ Rot(x=.5) @ T(0, .2, 0), glow=.94, wear=0)
    m.t(cyl(1.5, .5, 22, .05), 'paintrust', YEL, m=T(17.9, -7.6, 7) @ Rot(y=pi / 2)); m.t(cyl(1.25, .56, 22, .1), 'plain', (.03, .03, .03), m=T(17.88, -7.6, 7) @ Rot(y=pi / 2)); [m.t(box(.6, .1, 2.9, 0), 'paintrust', YEL, m=T(18.2, -7.6, 7) @ Rot(x=a)) for a in (0, pi / 3, -pi / 3)]
    for x, d in ((-.76, '-x'), (17.76, 'x')): m.p(panel(1, 1.6, 'bolts'), OR, m=face(x, -8, 5.8, d)); m.p(panel(.8, 1.2, 'louvre'), (.3, .32, .32), m=face(x, 8, 5.4, d))
    fit(m, (-45.3, -8.8, 0), (29, 8.8, 65.3)); return m
def crate():
    """Stacked container in a unit box (the copies are scaled to 2.5 x 2.6 x 12.2 m). Light: ribs come from the picture, frame, castings and locking bars are real."""
    m = Machine('crate'); W, H, L = 2.5, 2.6, 12.2; r = random.Random(6); INK = (.62, .61, .57); hit = lambda y, z, s: .05 * max(0, n3((y * .45, z * .8, s * 5), 1, 3)) * (1 - abs(z / 1.3) ** 4)
    for s in (-1, 1): n = 8; m.p(sheet([[(s * (W / 2 - .035 - hit(-L / 2 + L * i / n, z, s)), s * (-L / 2 + L * i / n), z) for i in range(n + 1)] for z in (-H / 2, 0, H / 2)], lambda i, j: suv('box', i / n, j / 2), lambda c, s=s: (s, 0, 0)), own=True, rough=.95)
    m.p(panel(W, H, 'boxend'), own=True, m=T(0, L / 2 - .03, 0) @ Rot(z=pi)); m.p(panel(W, H, 'box', u1=.2), own=True, m=T(0, -L / 2 + .03, 0)); m.p(sheet([[(x, y, H / 2 - .03) for y in (-L / 2, 0, L / 2)] for x in (-W / 2, W / 2)], lambda i, j: suv('roof', i / 2, j * .62), UP), own=True, rough=1.1)
    for sx in (-1, 1):
        for sy in (-1, 1): m.t(box(.15, .15, H, 0), 'plain', own=True, at=(sx * (W / 2 - .075), sy * (L / 2 - .075), 0)); [m.t(box(.2, .22, .14, 0), 'steel', (.3, .28, .25), at=(sx * (W / 2 - .09), sy * (L / 2 - .1), sz * (H / 2 - .06))) for sz in (-1, 1)]
        for z in (-1, 1): m.t(box(.09, L - .3, .14, 0), 'paintrust', own=True, at=(sx * (W / 2 - .045), 0, z * (H / 2 - .07)))
        for q in (.3, .84): m.t(poly_tube([(sx * q, L / 2 + .012, -H / 2 + .1), (sx * q, L / 2 + .012, H / 2 - .1)], .028, 4), 'steel', (.5, .5, .48), wear=0); m.t(box(.4, .03, .05, 0), 'steel', (.5, .5, .48), at=(sx * (q - .16), L / 2 + .03, -.2 - .1 * (q > .5)))
    def flat(txt, size, M):
        c = letters(txt, size, 1.06, cut=0); bmesh.ops.dissolve_limit(c, angle_limit=.3, verts=c.verts, edges=c.edges); bmesh.ops.triangulate(c, faces=c.faces); m.t(c, 'plain', INK, m=M, wear=.5)
    flat('HALCYON LINE', 1.0, T(W / 2 + .004, 1.4, .25) @ Rot(z=pi / 2)); flat('BRISK & SONS', 1.0, T(-W / 2 - .004, -1.2, .25) @ Rot(z=-pi / 2)); flat('BSKU 417', .2, T(-.62, L / 2 + .005, .95) @ Rot(z=pi)); [m.t(box(.012, 1.5, .16, 0), 'plain', (.62, .42, .05), at=(s * (W / 2 + .002), -s * 5, -.95), wear=.5) for s in (-1, 1)]
    for v in m.bm.verts:
        if v.co.z < .29 or v.co.xy.length > .01: v.co = Vector((v.co.x / W, v.co.y / L, v.co.z / H + .5))
    fit(m, (-.5, -.5, 0), (.5, .5, 1)); return m
def arch(x, y, z, r, s): q = cyl(r, .5, 22, 0); bmesh.ops.transform(q, matrix=T(x, y, z) @ Rot(y=-s * pi / 2), verts=q.verts); return q
def car():
    """Four-door saloon of the early nineties. Front toward +y, colour from the copy's seed."""
    m = Machine('car'); K = dict(own=True, rough=.42, wear=0, jit=0); BLK, GL = (.02, .02, .022), (.012, .018, .022)
    st = [(-2.165, .66, .33, .83), (-2.15, .77, .28, .885), (-2.08, .82, .24, .905), (-1.9, .85, .21, .92), (-1.62, .872, .19, .93), (-1.2, .887, .18, .925), (-.5, .896, .18, .90), (.3, .897, .18, .885), (.82, .892, .18, .865), (1.25, .885, .18, .825), (1.7, .872, .19, .775), (1.98, .852, .2, .735), (2.11, .82, .23, .705), (2.16, .76, .26, .67), (2.17, .66, .31, .62)]; WD = lambda y: next(a[1] + (b[1] - a[1]) * (y - a[0]) / (b[0] - a[0]) for a, b in zip(st, st[1:]) if a[0] <= y <= b[0])
    ax = (1.35, -1.35); bm = cut(shell(smooth_rows(st, 20), [(.86, 0), (.97, .1), (1, .3), (1, .52), (.985, .74), (.955, .88), (.9, .96), (.8, 1.0)], .015), *[arch(s * .98, y, .34, .385, s) for y in ax for s in (-1, 1)]); m.t(wells(bm, ax, .385, .34), 'plain', (.012, .012, .013), wear=0, rough=1.4); m.t(bm, 'plain', **K); m.t(box(1.4, 3.9, .03, 0), 'plain', (.015, .015, .015), at=(0, 0, .19), wear=0)
    for y in ax:
        for s in (-1, 1): wheel(m, s * .78, y, .33, .2, side=s); m.t(poly_tube([(s * (WD(y + math.cos(a) * .39) * (1 - .02 * max(0, math.sin(a)) ** 3) + .002), y + math.cos(a) * .39, .34 + math.sin(a) * .39) for a in [pi * (-.1 + 1.2 * i / 12) for i in range(13)]], .013, 4), 'plain', **K)
    # greenhouse: dark glass body, pillars and roof in body colour
    lo = [(x, y - .25) for x, y in rrect(1.52, 2.62, .28, 3)]; hi = [(x, y - .32) for x, y in rrect(1.16, 1.42, .22, 3)]; g = [[(x, y, .87) for x, y in lo], [(a * .62 + c * .38, b * .55 + d * .45, 1.18) for (a, b), (c, d) in zip(lo, hi)], [(x, y, 1.375) for x, y in hi]]; m.t(sheet(g, lambda i, j: (i * .3, j * .3), lambda c: (c.x, c.y + .3, .2)), 'plain', GL, rough=.12, wear=0, jit=0)
    roof = [[(x * k, (y + .32) * k - .32, z) for x, y in [(p[0] * 1.02, p[1]) for p in hi]] for k, z in ((1.03, 1.365), (1.0, 1.405), (.86, 1.43), (.45, 1.44), (.02, 1.44))]; m.t(sheet(roof, lambda i, j: (i * .2, j * .2), UP), 'plain', **K)
    P_ = lambda t, i: (Vector(g[0][i]).lerp(Vector(g[1][i]), t * 1.6) if t < .625 else Vector(g[1][i]).lerp(Vector(g[2][i]), (t - .625) / .375)); n = len(lo)
    for i in (3, 7, 11, 15): i = min(i, n - 1); m.t(poly_tube([P_(t, i) * 1.003 for t in (0, .3, .625, .8, 1)], .042, 6), 'plain', **K)
    for s in (-1, 1): m.t(poly_tube([(s * .758, -.28, .87), (s * .69, -.29, 1.18), (s * .588, -.3, 1.38)], .036, 6), 'plain', BLK, wear=0); m.t(poly_tube([(s * .775, 1.0, .885), (s * .772, -1.4, .925)], .012, 4), 'steel', (.5, .5, .5), wear=0); m.t(poly_tube([(s * .9, .93, .5), (s * .905, 0, .5), (s * .9, -.93, .52)], .02, 5), 'plain', BLK, wear=0)
    # shut lines, handles, mirrors
    for s in (-1, 1):
        for y0 in (.86, -.24): m.t(poly_tube([(s * .885, y0, .86), (s * .899, y0, .7), (s * .8975, y0, .4), (s * .876, y0, .25)], .006, 4), 'plain', (.005, .005, .005), wear=0)
        m.t(poly_tube([(s * .885, -.92, .86), (s * .897, -1.0, .72)], .006, 4), 'plain', (.005, .005, .005), wear=0); [m.t(box(.03, .17, .03, .01), 'plain', BLK, at=(s * .905, y, .74), wear=0) for y in (-.08, -.85)]; m.t(box(.16, .1, .13, .035, 2), 'plain', at=(s * .93, .72, .98), **K); m.t(box(.12, .01, .09, 0), 'steel', (.6, .6, .6), at=(s * .93, .665, .98), rough=.2, wear=0)
    # nose and tail
    m.t(box(1.52, .22, .2, .06, 2), 'plain', BLK, at=(0, 2.1, .4), rough=1.2); m.t(box(1.56, .22, .22, .06, 2), 'plain', BLK, at=(0, -2.09, .44), rough=1.2); m.t(box(.62, .05, .13, .015), 'plain', (.01, .01, .01), at=(0, 2.165, .585), wear=0); [m.t(box(.6, .02, .014, 0), 'steel', (.5, .5, .5), at=(0, 2.195, .55 + i * .035), wear=0) for i in range(3)]
    for s in (-1, 1): m.t(box(.38, .1, .14, .025, 2), 'plain', (1, .92, .74), m=T(s * .53, 2.135, .585) @ Rot(z=-s * .12), glow=.42, rough=.15, wear=0); m.t(box(.14, .12, .12, .02), 'plain', (1, .42, .04), m=T(s * .775, 2.075, .58) @ Rot(z=-s * .6), glow=.12, rough=.3, wear=0); m.t(box(.4, .07, .16, .02), 'plain', (1, .03, .02), at=(s * .55, -2.15, .76), glow=.42, rough=.2, wear=0); m.t(box(.12, .07, .07, .012), 'plain', (.8, .8, .76), at=(s * .29, -2.155, .76), rough=.2, wear=0)
    m.t(box(.5, .015, .12, .006), 'plain', (.7, .69, .6), at=(0, -2.205, .5), wear=0); m.t(letters('NH 4417', .1, cut=0), 'plain', (.03, .03, .05), at=(0, -2.216, .5), wear=0); m.t(box(.5, .015, .12, .006), 'plain', (.7, .69, .6), at=(0, 2.213, .4), wear=0); m.t(poly_tube([(-.45, -2.0, .24), (-.45, -2.18, .23)], .03, 8, True), 'steel', (.3, .3, .3)); m.t(poly_tube([(.5, -1.35, 1.0), (.5, -1.55, 1.5)], .006, 4), 'plain', BLK, wear=0); [m.t(poly_tube([(x, 1.02, .885), (x - .42, .82, 1.0)], .008, 4), 'plain', BLK, wear=0) for x in (.5, -.05)]
    for x in (-.3, .3): m.t(box(.42, .1, .5, .05, 1), 'plain', (.05, .05, .055), at=(x, -.05, .98), wear=0)
    fit(m, (-.98, -2.17, 0), (.98, 2.17, 1.44)); return m
def van():
    """Delivery van. Front toward +y."""
    m = Machine('van'); K = dict(own=True, rough=.5, wear=0, jit=0); BLK, GL, WHT = (.02, .02, .022), (.012, .018, .022), (.62, .61, .57)
    st = [(2.5, .74, .42, .92), (2.46, .88, .34, 1.0), (2.36, .94, .3, 1.07), (2.1, .975, .28, 1.24), (1.82, .985, .27, 1.72), (1.6, .985, .27, 2.1), (1.4, .985, .27, 2.27), (1.1, .985, .27, 2.31), (0, .985, .27, 2.325), (-1.4, .985, .27, 2.32), (-2.3, .98, .27, 2.3), (-2.46, .96, .3, 2.26), (-2.5, .9, .36, 2.2)]
    st = st[::-1]; bm = shell(smooth_rows(st, 16), [(.9, 0), (.985, .04), (1, .12), (1, .45), (.985, .78), (.95, .94), (.87, .99)], .02); ax = (1.6, -1.6); T_ = [arch(s * 1.06, y, .37, .42, s) for y in ax for s in (-1, 1)]
    bm = cut(bm, *T_); m.t(wells(bm, ax, .42, .37), 'plain', (.012, .012, .013), wear=0, rough=1.4); m.t(bm, 'plain', **K); m.t(box(1.6, 4.6, .03, 0), 'plain', (.015, .015, .015), at=(0, 0, .285), wear=0)
    for y in ax:
        for s in (-1, 1): wheel(m, s * .88, y, .37, .22, (.42, .43, .44), 6, s); m.t(cyl(.4, .02, 16, 0), 'plain', BLK, m=T(s * .6, y, .37) @ Rot(y=pi / 2), wear=0); m.t(poly_tube([(s * .988, y + math.cos(a) * .43, .37 + math.sin(a) * .43) for a in [pi * i / 12 for i in range(13)]], .02, 5), 'plain', BLK, wear=0)
    ys = lambda z: 2.1 - (z - 1.24) / (2.1 - 1.24) * .5; m.t(sheet([[(x * (1 - .12 * j / 3), ys(1.3 + j * .23) + .035 - abs(x) ** 3 * .05, 1.3 + j * .23) for x in (-.86, -.6, -.3, 0, .3, .6, .86)] for j in range(4)], lambda i, j: (i * .3, j * .25), lambda c: (0, 1, .5)), 'plain', GL, rough=.1, wear=0, jit=0); m.t(poly_tube([(-.9, ys(1.28) + .01, 1.28), (0, ys(1.28) + .05, 1.28), (.9, ys(1.28) + .01, 1.28)], .025, 5), 'plain', BLK, wear=0); [m.t(poly_tube([(x, 2.13, 1.28), (x - .55, 2.0, 1.52)], .01, 4), 'plain', BLK, wear=0) for x in (.7, .05)]
    for s in (-1, 1):
        w_ = [(1.86, 1.28), (.98, 1.28), (.98, 1.92), (1.52, 1.92)]; bm = bmesh.new(); bm.faces.new([bm.verts.new((s * (.99 - .02 * (z > 1.5)), y, z)) for y, z in w_]); m.t(facing(bm, lambda c, s=s: (s, 0, 0)), 'plain', GL, rough=.1, wear=0, jit=0); m.t(poly_tube([(s * (.99 - .02 * (z > 1.5)), y, z) for y, z in w_ + w_[:1]], .018, 5), 'plain', BLK, wear=0)
        m.t(box(.012, 4.0, .16, 0), 'plain', WHT, at=(s * .988, -.4, 1.12), wear=0); m.t(letters('PRONTO', .5, 1.1, cut=0), 'plain', WHT, m=T(s * .982, -.75, 1.62) @ Rot(z=s * pi / 2) @ Rot(x=-.02), wear=0); m.t(letters('anything, any night', .15, 1.1, cut=0), 'plain', WHT, m=T(s * .988, -.75, 1.3) @ Rot(z=s * pi / 2), wear=0)
        for y0 in (.9, -.35): m.t(poly_tube([(s * .955, y0, 2.14), (s * .985, y0, 1.6), (s * .99, y0, .5), (s * .98, y0, .34)], .007, 4), 'plain', (.005, .005, .005), wear=0)
        m.t(box(.02, 2.2, .035, .005), 'steel', (.3, .3, .3), at=(s * .99, -1.25, 1.22)); [m.t(box(.035, .2, .04, .012), 'plain', BLK, at=(s * .998, y, 1.12), wear=0) for y in (1.06, .75)]; m.t(box(.14, .1, .3, .04, 2), 'plain', BLK, at=(s * 1.04, 1.9, 1.44), wear=0); m.t(poly_tube([(s * 1.0, 1.0, .66), (s * 1.0, -1.1, .66)], .03, 5), 'plain', BLK, wear=0)
        m.t(box(.32, .12, .2, .03, 2), 'plain', (1, .92, .74), m=T(s * .62, 2.475, .84) @ Rot(z=-s * .1), glow=.42, rough=.15, wear=0); m.t(box(.14, .06, .5, .02), 'plain', (1, .03, .02), at=(s * .87, -2.485, 1.1), glow=.4, rough=.2, wear=0); m.t(box(.12, .065, .12, .01), 'plain', (1, .42, .04), at=(s * .87, -2.487, .9), glow=.1, rough=.3, wear=0)
        m.t(box(.62, .02, .5, .03), 'plain', GL, at=(s * .4, -2.495, 1.72), rough=.1, wear=0); m.t(box(.03, .05, .9, .008), 'steel', (.4, .4, .4), at=(s * .07, -2.52, 1.1)); [m.t(cyl(.02, .1, 8, 0), 'steel', (.3, .3, .3), at=(s * .955, -2.49, z)) for z in (.7, 1.4, 2.0)]
    m.t(poly_tube([(0, -2.508, .4), (0, -2.508, 2.2)], .008, 4), 'plain', (.005, .005, .005), wear=0); m.t(box(1.9, .18, .2, .05, 2), 'plain', BLK, at=(0, 2.48, .5), rough=1.2); m.t(box(1.86, .16, .18, .05, 2), 'plain', BLK, at=(0, -2.49, .44), rough=1.2); m.t(box(.72, .04, .16, .01), 'plain', (.01, .01, .01), at=(0, 2.505, .8), wear=0); [m.t(box(.7, .02, .018, 0), 'steel', (.45, .45, .45), at=(0, 2.53, .75 + i * .045), wear=0) for i in range(3)]; m.t(box(.5, .015, .12, .006), 'plain', (.7, .69, .6), at=(-.48, -2.515, .72), wear=0); m.t(letters('NH 2085', .1, cut=0), 'plain', (.03, .03, .05), at=(-.48, -2.526, .72), wear=0)
    for y in (.6, -.6, -1.8): m.t(poly_tube([(-.82, y, 2.36), (.82, y, 2.36)], .022, 5), 'steel', (.5, .5, .5))
    for x in (-.8, .8): m.t(poly_tube([(x, .8, 2.36), (x, -2, 2.36)], .022, 5), 'steel', (.5, .5, .5))
    fit(m, (-1.08, -2.53, 0), (1.08, 2.57, 2.35)); return m
def scaffold():
    m = Machine('scaffold'); GAL, PL = (.42, .43, .44), (.4, .31, .2); r = random.Random(5); Y = [-4.5, -1.5, 1.5, 4.5]; Z = [2.4 + i * 2.5 for i in range(5)]
    for x in (0, 1.3):
        for y in Y: m.t(poly_tube([(x, y, .12), (x, y, 6.6), (x, y, 13)], .032, 7, True), 'steel', GAL, wear=.2); m.t(box(.17, .17, .015, 0), 'steel', GAL, at=(x, y, .008)); m.t(cyl(.022, .3, 7, 0), 'steel', (.3, .3, .3), at=(x, y, 0)); m.t(box(.3, .3, .05, .008), 'wood', PL, at=(x, y, -.02)); [m.t(cyl(.05, .09, 8, 0), 'steel', (.32, .3, .27), at=(x, y, z - .1)) for z in Z]
        for z in Z: m.t(poly_tube([(x, -4.65, z - .05), (x, 4.65, z - .05)], .027, 6, True), 'steel', GAL, wear=0); [m.t(poly_tube([(x, -4.6, z + h), (x, 4.6, z + h)], .024, 6, True), 'steel', GAL, wear=0) for h in ((.5, 1.0) if x == 0 else (1.0,)) if z + h < 13]
    for z in Z:
        for y in Y: m.t(poly_tube([(-.12, y, z - .09), (1.42, y, z - .09)], .026, 6, True), 'steel', GAL, wear=0)
        for b in range(3):
            for k in range(5):
                if r.random() < .06: continue
                m.t(box(.225, 3.02, .04, 0), 'wood', PL, m=T(.13 + k * .24, -3 + b * 3 + r.uniform(-.04, .04), z + (b == 1) * .035) @ Rot(z=r.uniform(-.008, .008)), jit=.25); [m.t(box(.23, .03, .046, 0), 'steel', (.35, .35, .35), at=(.13 + k * .24, -3 + b * 3 + q * 1.5, z + (b == 1) * .035), wear=0) for q in (-1, 1)]
        m.t(box(.025, 9, .17, .004), 'wood', (.5, .36, .12), at=(-.03, 0, z + .1))
    for i, z in enumerate([0] + Z[:-1]): b = i % 3; y0, y1 = (Y[b], Y[b + 1]) if i % 2 else (Y[b + 1], Y[b]); m.t(poly_tube([(-.05, y0, z), (-.05, y1, Z[i] - .05)], .025, 6, True), 'steel', GAL, wear=0); M = T(.75, 3.6 if i % 2 else 2.2, z + .05) @ Rot(x=.18 if i % 2 else -.18); [m.t(poly_tube([(q, 0, 0), (q, 0, 2.9)], .02, 5), 'steel', GAL, m=M, wear=0) for q in (-.2, .2)]; [m.t(poly_tube([(-.2, 0, .3 * k), (.2, 0, .3 * k)], .014, 4), 'steel', GAL, m=M, wear=0) for k in range(1, 10)]
    # debris netting with folds, laced to the rails, and a sheet hanging loose
    def net(y0, y1, z0, z1, tint, sd):
        f = lambda u, v: (-.09 - .07 * abs(math.sin(u * 14 + sd)) * (.3 + v) - .05 * v * math.sin(u * 5 + sd), y0 + (y1 - y0) * u, z1 - (z1 - z0) * v - .06 * math.sin(u * 9.4) ** 2 * (1 - v)); m.t(surf(f, 26, 9, thick=.008), 'plain', tint, rough=1.7, wear=0)
    net(-4.5, 1.45, 6.2, 12.7, (.03, .11, .075), 1); net(1.55, 4.5, 8.7, 12.7, (.035, .125, .085), 4); m.t(box(.03, 2.4, 1.1, .01), 'plain', (.62, .61, .57), at=(-.16, 3, 6.4), wear=0); m.t(letters('OAK & IRON', .34, cut=0), 'plain', (.05, .12, .3), m=T(-.18, 3, 6.58) @ Rot(z=-pi / 2), wear=0); m.t(letters('SCAFFOLDING', .22, cut=0), 'plain', (.05, .12, .3), m=T(-.18, 3, 6.2) @ Rot(z=-pi / 2), wear=0)
    m.t(poly_tube([(.65, 4.3, 12.5), (.65, 5.3, 12.55)], .03, 6, True), 'steel', GAL) if False else None; m.t(cyl(.15, .3, 14, .01, r1=.17), 'plain', (.03, .03, .03), at=(.9, -3.4, Z[0] + .02)); [m.t(box(.3, .42, .13, .02), 'stone', (.4, .39, .36), at=(.7, -1 + (k % 2) * .03, Z[1] + .06 + k * .135)) for k in range(4)]; lamp(m, (-.08, -4.5, 2.9), .07, (1, .5, .06)); lamp(m, (-.08, 4.5, 2.9), .07, (1, .5, .06))
    fit(m, (-.1, -4.54, -.02), (1.34, 4.54, 13)); return m
def vending():
    """Two drinks machines side by side, fronts toward -x."""
    m = Machine('vending'); W, D, H = 1.05, .8, 1.95; DK = (.03, .03, .035)
    for own, y in ((True, 0), (False, -1.15)):
        M = T(0, y, 0) @ Rot(z=-pi / 2); K = dict(own=True) if own else dict(tint=(.62, .61, .57)); F = -D / 2  # local: x along the front, -y out of the front
        q = lambda w, h, d, x, y_, z, b=0: m.t(box(w, d, h, b, 2 if b else 1), 'plain', m=M @ T(x, y_, z), rough=.7, jit=0, **K); fd = .26; q(W, H - .07, D - fd, 0, fd / 2, H / 2 + .035, .02); fy = F + fd / 2; q(.1, H - .07, fd, -W / 2 + .05, fy, H / 2 + .035, .012); q(.1, H - .07, fd, W / 2 - .05, fy, H / 2 + .035, .012); q(W - .18, .21, fd, 0, fy, H - .105); q(W - .18, .46, fd, 0, fy, .67); q(W - .18, .17, fd, 0, fy, .155); q(.22, .22, fd, .34, fy, .34); q(.06, .22, fd, -.41, fy, .34)
        m.t(box(W - .22, .02, .82, 0), 'plain', (.78, .9, 1), m=M @ T(0, F + .235, 1.32), glow=.42, wear=0, rough=.5); [m.t(box(W - .22, .22, .018, 0), 'plain', (.72, .72, .7), m=M @ T(0, F + .12, z), wear=0) for z in (.925, 1.2, 1.475)]; [m.t(box(W - .22, .012, .04, 0), 'plain', (.8, .8, .76), m=M @ T(0, F + .005, z - .01), wear=0) for z in (.925, 1.2, 1.475)]
        C = [(.6, .05, .03), (.05, .32, .14), (.62, .42, .04), (.04, .14, .42), (.55, .55, .52), (.45, .16, .04), (.3, .06, .3)]
        for row, z in enumerate((.935, 1.21, 1.485)):
            for k in range(8):
                c = C[(k * 3 + row * 2 + own) % 7]; q = M @ T(-.36 + k * .103, F + .075, z)
                if row == 0: m.t(lathe([(0, 0), (.029, .004), (.032, .02), (.032, .115), (.026, .128), (0, .13)], 7), 'steel', c, m=q, wear=0, jit=0)
                else: m.t(lathe([(.03, 0), (.031, .1), (.026, .135), (.012, .165), (.012, .19), (0, .192)], 6), 'plain', c, m=q, wear=0, rough=.3, jit=0)
                m.t(box(.05, .012, .016, .002), 'plain', (.2, .9, 1) if (k + row) % 4 else (1, .15, .05), m=M @ T(-.36 + k * .103, F - .004, z - .02), glow=.3, wear=0)
        m.t(box(W - .19, .012, .83, 0), 'plain', DK, m=M @ T(0, F + .5, 1.32), wear=0) if False else None; o = [(-W / 2 + .1, .9), (W / 2 - .1, .9), (W / 2 - .1, 1.74), (-W / 2 + .1, 1.74), (-W / 2 + .1, .9)]; m.t(poly_tube([(x, F - .003, z) for x, z in o], .014, 5), 'steel', (.5, .5, .5), m=M, wear=0)
        m.t(box(.6, .02, .17, .006), 'plain', DK, m=M @ T(-.08, F + .02, .335) @ Rot(x=-.15), rough=.4, wear=0); m.t(box(.12, .02, .3, .008), 'steel', (.42, .42, .42), m=M @ T(.39, F - .004, .62)); m.t(box(.07, .012, .008, 0), 'plain', (.01, .01, .01), m=M @ T(.39, F - .016, .7), wear=0); m.t(box(.09, .03, .05, .008), 'plain', DK, m=M @ T(.39, F - .012, .58), wear=0); m.t(cyl(.022, .02, 10, .003), 'steel', (.6, .6, .6), m=M @ T(.39, F - .012, .5) @ Rot(x=pi / 2)); m.t(box(.1, .012, .035, 0), 'plain', (1, .2, .05), m=M @ T(.39, F - .012, .755), glow=.5, wear=0)
        m.t(box(W - .16, .03, .13, .01), 'plain', (.85, .95, 1) if own else (1, .35, .3), m=M @ T(0, F - .004, 1.835), glow=.6, wear=0); m.t(letters('FIZZ POP' if own else 'HOT + COLD', .105, 1.1, cut=0), 'plain', (.5, .03, .03) if own else (.95, .95, .9), m=M @ T(0, F - .022, 1.835), wear=0); m.t(letters('PEACH  MELON  LIME', .055, 1.1, cut=0), 'plain', (.95, .95, .9) if own else (.5, .05, .04), m=M @ T(-.12, F - .003, .8), wear=0)
        m.p(panel(.7, .16, 'louvre', v0=.1, v1=.4), (.1, .1, .1), m=M @ T(-.02, F - .003, .13)); m.p(panel(.7, 1.1, 'grille'), (.2, .2, .2), m=M @ T(0, D / 2 + .003, .8) @ Rot(z=pi)); [m.t(cyl(.03, .08, 8, 0), 'plain', DK, m=M @ T(x, yy, 0), wear=0) for x in (-.45, .45) for yy in (-.32, .32)]; m.t(box(.2, .004, .14, 0), 'plain', (.75, .6, .06), m=M @ T(-.36, F - .003, .62) @ Rot(y=.06), wear=.6)
    m.t(cyl(.17, .7, 16, .02), 'plain', (.1, .24, .4), at=(-.12, .78, 0), wear=1) if False else None
    fit(m, (-.46, -1.68, 0), (.4, .53, 1.95)); return m
MAKE = {'crane': (crane, 2.5), 'crate': (crate, .3), 'car': (car, .6), 'van': (van, .7), 'scaffold': (scaffold, .8), 'vending': (vending, .4)}
if __name__ == '__main__':
    want = sys.argv[sys.argv.index('--') + 1].split(',') if '--' in sys.argv else list(MAKE); pk = Pack('try_ships.bin' if '--' in sys.argv else 'ships_neon.bin')
    for n in want: f, ao = MAKE[n]; pk.add(f(), lods=(1, .2), ao=ao, sharp=.6)
    pk.save()
