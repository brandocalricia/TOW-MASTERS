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
MAKE = {'crane': (crane, 2.5)}
if __name__ == '__main__':
    want = sys.argv[sys.argv.index('--') + 1].split(',') if '--' in sys.argv else list(MAKE); pk = Pack('try_ships.bin' if '--' in sys.argv else 'ships_neon.bin')
    for n in want: f, ao = MAKE[n]; pk.add(f(), lods=(1, .2), ao=ao, sharp=.6)
    pk.save()
