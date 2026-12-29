# Sunken City: the drowned bus with a garden on its roof.
# blender --background --factory-startup --python tools/blender/props/ships_sunken.py [-- name]
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from shipkit import *; from shipkit import _strip; from common import leaves, ivy
ss = lambda a, b, x: (lambda t: t * t * (3 - 2 * t))(min(max((x - a) / (b - a), 0), 1))
def bus():
    """City bus, front toward +y, floor under water. Old box: 2.6 x 10 m, -0.55 to 2.35 without the plants."""
    m = Machine('bus'); r = random.Random(9); R.seed(9); OCH, RST, CRM, DK, GL = (.5, .32, .06), (.2, .08, .035), (.55, .5, .38), (.02, .02, .02), (.02, .035, .035); W, L, Z0, ZW, ZT = 1.29, 4.98, -.55, .92, 1.86
    # lower body all round, waist to roof as frames with real openings
    ring_ = lambda w, l, rr=.2: rrect(w * 2, l * 2, rr, 4); m.p(walls(ring_(W, L), Z0, .57, .1, 'wall', .97, splits=1.2), OCH, 1.3); m.p(walls(ring_(W, L), .57, ZW, .3, 'wall', .45, splits=1.6), CRM, 1.3)
    m.p(walls(ring_(W - .05, L - .05)[::-1], Z0, ZW, .5, 'wall', .93, splits=2.5), (.16, .13, .09), 1.2); m.p(walls(ring_(W, L), ZT, 2.12, .3, 'wall', .4, splits=1.6), CRM, 1.1)
    roof = [[(x * k, y * (1 - (1 - k) * .28), z) for x, y in ring_(W, L)] for k, z in ((1, 2.12), (.975, 2.22), (.9, 2.3), (.6, 2.345), (.02, 2.355))]; m.t(sheet(roof, lambda i, j: (roof[j][i][0], roof[j][i][1]), UP), 'paintrust', CRM, scale=1.5); m.t(facing(_strip([[(x * k, y, 2.08) for x, y in ring_(W - .06, L - .06)] for k in (1, .01)], False, lambda i, j: (i * .3, j)), lambda c: (0, 0, -1)), 'plain', (.2, .19, .16), wear=0)
    P_ = [(s * (W - .03), y) for s in (-1, 1) for y in (-4.62, -3.12, -1.62, -.12, 1.38, 2.88, 4.3)] + [(x, s * (L - .03)) for s in (-1, 1) for x in (-1.0, 1.0)]
    for x, y in P_: m.t(box(.12, .12, ZT - ZW + .06, .012), 'paintrust', CRM, at=(x, y, (ZW + ZT) / 2))
    for s in (-1, 1):
        m.t(box(.05, 9.3, .06, .012), 'steel', (.4, .39, .36), at=(s * (W + .005), -.1, ZW)); m.t(box(.03, 9.4, .2, .01), 'paintrust', (.33, .07, .04), at=(s * (W + .01), -.05, .36)); m.t(poly_tube([(s * (W + .02), -4.7, 2.13), (s * (W + .02), 4.7, 2.13)], .022, 5), 'steel', (.4, .39, .36))
        for k in range(6):  # some panes whole, some broken to teeth, one slid open
            y0, y1 = -4.56 + k * 1.5, -3.18 + k * 1.5
            if s > 0 and k == 5: continue
            q = r.random(); fx = s * (W - .035); [m.t(box(.04, .04, ZT - ZW, 0), 'plain', DK, at=(fx, y, (ZW + ZT) / 2), wear=0) for y in (y0 + .02, y1 - .02)]
            if q < .5: bm = bmesh.new(); bm.faces.new([bm.verts.new((fx, y, z)) for y, z in ((y0, ZW), (y1, ZW), (y1, ZT), (y0, ZT))]); m.t(facing(bm, lambda c, s=s: (s, 0, 0)), 'plain', GL, rough=.14, wear=0)
            else:
                for e in range(9): yy = y0 + (y1 - y0) * (e + .5) / 9; h = .08 + r.random() ** 2 * .42; up = r.random() < .3; bm = bmesh.new(); bm.faces.new([bm.verts.new((fx, y, z)) for y, z in ((yy - .08, ZT if up else ZW), (yy + .08, ZT if up else ZW), (yy + r.uniform(-.06, .06), (ZT - h) if up else (ZW + h)))]); m.t(facing(bm, lambda c, s=s: (s, 0, 0)), 'plain', (.1, .16, .15), rough=.14, wear=0)
            m.t(box(.03, y1 - y0, .035, 0), 'plain', DK, at=(fx, (y0 + y1) / 2, 1.56), wear=0)
    # front: two-piece screen, destination blind, lights, wipers, grille, bumper; back window and engine lid
    fy = L + .004
    for s in (-1, 1): bm = bmesh.new(); bm.faces.new([bm.verts.new((s * x, fy - .02, z)) for x, z in ((.06, .82), (1.08, .82), (1.06, 1.72), (.06, 1.72))]); m.t(facing(bm, lambda c: (0, 1, 0)), 'plain', GL, rough=.12, wear=0); m.t(poly_tube([(s * x, fy, z) for x, z in ((.06, .82), (1.08, .82), (1.06, 1.72), (.06, 1.72), (.06, .82))], .026, 5), 'plain', DK, wear=0); m.t(poly_tube([(s * .3, fy + .03, .8), (s * .72, fy + .03, 1.4)], .012, 4), 'steel', (.12, .12, .12)); m.t(cyl(.15, .06, 16, .015), 'steel', (.42, .41, .38), m=T(s * .92, fy - .02, .3) @ Rot(x=-pi / 2)); m.t(lathe([(.125, 0), (.1, .035), (0, .05)], 14), 'plain', (.5, .5, .42), m=T(s * .92, fy + .035, .3) @ Rot(x=-pi / 2), rough=.2, wear=0); m.t(box(.12, .05, .08, .015), 'plain', (.55, .2, .02), at=(s * .92, fy, .56), wear=0); m.t(poly_tube([(s * 1.2, fy - .06, 1.7), (s * 1.42, fy + .22, 1.72), (s * 1.42, fy + .22, 1.5)], .018, 5), 'steel', (.3, .3, .3)); m.t(box(.2, .05, .34, .03, 2), 'plain', DK, at=(s * 1.42, fy + .22, 1.36), wear=0)
    m.t(box(1.7, .06, .3, .02), 'plain', DK, at=(0, fy, 1.95), wear=0); m.t(letters('12  HARBOUR LOOP', .17, 1.05, cut=0), 'plain', (.75, .62, .25), m=face(0, fy + .034, 1.95, 'y'), wear=0); m.p(panel(1.1, .3, 'louvre', v0=.1, v1=.5), (.2, .19, .17), m=face(0, fy + .008, .28, 'y')); m.t(box(2.5, .14, .2, .05, 2), 'paintrust', (.3, .29, .26), at=(0, fy + .03, -.06)); m.t(box(.5, .02, .13, .006), 'plain', (.6, .59, .5), at=(0, fy + .11, -.05)); m.p(panel(1.7, .62, 'grille'), (.22, .18, .1), m=face(0, -L - .008, .3, '-y')); bm = bmesh.new(); bm.faces.new([bm.verts.new((x, -L + .02, z)) for x, z in ((-.94, .98), (.94, .98), (.94, 1.72), (-.94, 1.72))]); m.t(facing(bm, lambda c: (0, -1, 0)), 'plain', GL, rough=.14, wear=0); [m.t(box(.16, .05, .3, .015), 'plain', (.4, .03, .02), at=(s * 1.02, -L - .01, .5), rough=.3, wear=0) for s in (-1, 1)]
    # entrance, one leaf hanging open; seats and poles inside
    m.t(box(.05, .06, 2.4, .01), 'plain', DK, at=(W, 2.98, .66), wear=0); m.t(box(.05, .06, 2.4, .01), 'plain', DK, at=(W, 4.24, .66), wear=0); D = T(W + .02, 4.2, .7) @ Rot(z=.95); m.t(box(.05, .6, 2.3, .015), 'paintrust', OCH, m=D @ T(0, -.3, 0)); m.t(box(.06, .42, .9, .02), 'plain', GL, m=D @ T(0, -.3, .55), rough=.14, wear=0); m.t(poly_tube([(.07, -.1, -.3), (.12, -.1, .2), (.07, -.1, .5)], .014, 5), 'steel', (.5, .48, .4), m=D)
    for k in range(7):
        for x in (-.85, -.4, .4, .85): (k == 6 and x > 0) or m.t(box(.42, .09, .62, .04, 2), 'plain', [(.2, .06, .05), (.07, .14, .16)][k % 2], m=T(x, -4 + k * 1.15, .98 + r.uniform(-.04, .02)) @ Rot(x=.14 + r.uniform(-.06, .06)), rough=1.4)
        for x in (-.62, .62): m.t(poly_tube([(x, -3.95 + k * 1.15, .5), (x, -3.95 + k * 1.15, 1.32), (x, -3.7 + k * 1.15, 2.08)], .016, 5), 'steel', (.5, .42, .2), wear=0)
    m.p(plate(ring_(W - .06, L - .06), .1, step=2), (.1, .09, .07), 1.2); m.t(torus(.24, .02, 18, 6), 'plain', DK, m=T(-.6, 4.4, 1.0) @ Rot(x=.9), wear=0); m.t(box(.4, .06, .22, .02), 'plain', CRM, at=(0, -L - .02, 2.02))
    # soil, moss and plants on the roof
    m.t(surf(lambda u, v: ((u - .5) * 2.15, (v - .5) * 8.9 - .1, 2.33 + .1 * math.sin(pi * u) ** .5 * math.sin(pi * v) ** .3 + .08 * fbm((u * 2, v * 8, 1), 1.4, 4, 3)), 14, 44), 'lichen', (.1, .135, .035), rough=1.4, wear=0, paint=lambda c: ((.09, .065, .04) if fbm(c, 1.1, 3, 5) > .12 else (.1 + .04 * n3(c, 2, 1), .14, .035),))
    m.t(facing(_strip([[(x * 1.004, y * 1.001, z) for x, y in ring_(W, L)] for z in (Z0, -.12)], False, lambda i, j: (i * .4, j * .43)), lambda c: (c.x, c.y, 0)), 'paintrust', (.3, .17, .05))
    for i in range(16):  # ferns, grass tufts, small bushes
        x, y = r.uniform(-.9, .9), r.uniform(-4.4, 4.2); b = Vector((x, y, 2.4)); kind = i % 3
        if kind == 0:
            for q in range(6): a = q * 1.047 + r.random(); d = Vector((math.cos(a), math.sin(a), .75)); leaves(m, [(b + d * .05 * j + Vector((0, 0, -.012 * j * j)), (math.cos(a + s * 1.2), math.sin(a + s * 1.2), .15)) for j in range(1, 6) for s in (-1, 1)], .15, .045, (.09, .2, .035))
        elif kind == 1: leaves(m, [(b + Vector((r.gauss(0, .1), r.gauss(0, .1), 0)), (r.gauss(0, .3), r.gauss(0, .3), 1)) for _ in range(16)], .4, .022, (.17, .24, .06), .4)
        else: h = r.uniform(.3, .62); m.t(poly_tube([b, b + Vector((.03, .02, h * .8))], .014, 5), 'bark', (.14, .1, .07)); leaves(m, [(b + Vector((r.gauss(0, .16), r.gauss(0, .16), h * r.uniform(.45, 1.25))), (r.gauss(0, 1), r.gauss(0, 1), r.uniform(-.2, 1))) for _ in range(34)], .14, .075, [(.1, .2, .04), (.13, .21, .035), (.07, .16, .05)][i % 3])
    for s, y, z1, wob in ((-1, -3.4, .1, .3), (-1, 1.0, .5, -.4), (1, -1.6, .0, .35), (1, 2.6, .9, .2), (-1, 3.7, .2, .2)): ivy(m, [(s * .8, y, 2.42), (s * 1.18, y + wob * .3, 2.36), (s * 1.34, y + wob * .5, 2.05), (s * 1.34, y + wob, 1.4), (s * 1.35, y + wob * .6, z1)], .13, 24, .13)
    for v in m.bm.verts:
        a = ss(.62, .1, v.co.z + .16 * n3(v.co, 1.6, 4)); c = v[m.col]
        if a > 0 and v[m.mat].y < .5: v[m.col] = (c.x * (1 - a * .74), c.y * (1 - a * .58), c.z * (1 - a * .7), 1)
    fit(m, (-1.3, -5, -.55), (1.3, 5.04, 3.2)); return m
MAKE = {'bus': (bus, .9)}
if __name__ == '__main__':
    want = sys.argv[sys.argv.index('--') + 1].split(',') if '--' in sys.argv else list(MAKE); pk = Pack('try_ships.bin' if '--' in sys.argv else 'ships_sunken.bin')
    for n in want: f, ao = MAKE[n]; pk.add(f(), lods=(1, .2), ao=ao, sharp=.6)
    pk.save()
