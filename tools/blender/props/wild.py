# Animals. Noses point forward (y). Lofted bodies, one mesh each; the game bends and flaps them.
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from common import *
P = Pack('wild.bin')
def body(m, secs, paint, seg=26, n=44, rough=.35, layer='plain'):
    """secs: (y, half width, top, bottom) joined smoothly."""
    ys = [smooth_profile([(a[k] + 5, a[0]) for a in secs], 8) for k in (1, 2, 3)]
    def f(u, v):
        k = min(len(ys[0]) - 1.001, v * (len(ys[0]) - 1)); j = int(k); t = k - j; w, up, dn = [q[j][0] * (1 - t) + q[j + 1][0] * t - 5 for q in ys]; y = ys[0][j][1] * (1 - t) + ys[0][j + 1][1] * t; a = u * 2 * pi; c, s = math.cos(a), math.sin(a); mid = (up + dn) / 2; return (math.copysign(abs(c) ** .92, c) * max(w, .001), y, mid + s * (up - dn) / 2)
    m.add(surf(f, seg, n, True), layer, (.3, .3, .3), paint=paint, rough=rough, jit=0)
def fin(m, root, tip, chord, tipc, th, col, sweep=.3, bow=0, rough=.35):
    a, b = Vector(root), Vector(tip); ax = (b - a).normalized(); f = Vector((0, 1, 0)); nrm = ax.cross(f).normalized()
    def g(u, v): c = chord * (1 - v) ** .7 + tipc * v; a2 = u * 2 * pi; p = a.lerp(b, v) + Vector((0, -sweep * v * v, 0)) + nrm * bow * math.sin(v * pi); return p + f * (math.cos(a2) * c * .5 - c * .1) + nrm * math.sin(a2) * th * (1 - v * .85) * (.6 + .4 * math.cos(a2))
    bm = surf(g, 14, 12, True); m.add(bm, 'plain', col, rough=rough, jit=0)
GR, LT = (.09, .115, .14), (.55, .57, .58)
m = Model('dolphin'); dp = lambda c: (GR if c.z > .03 + .05 * math.sin(c.y * 2.2) else ((.26, .3, .34) if c.z > -.09 else LT),)
body(m, [(1.26, .0, -.03, -.05), (1.23, .045, .0, -.075), (1.04, .06, .02, -.09), (.96, .1, .07, -.11), (.84, .17, .19, -.16), (.5, .245, .27, -.25), (.05, .27, .29, -.28), (-.45, .2, .2, -.2), (-.9, .09, .1, -.09), (-1.2, .035, .05, -.04), (-1.26, .0, .01, .0)], dp)
fin(m, (0, .02, .24), (0, -.24, .56), .42, .05, .035, GR, .1); [(fin(m, (s * .2, .5, -.12), (s * .52, .24, -.34), .24, .04, .03, GR, .06), fin(m, (0, -1.12, .01), (s * .38, -1.27, .01), .26, .03, .025, GR, .1), m.add(ball(.02, 10, 8), 'plain', (.01, .01, .01), at=(s * .158, .82, .0), rough=.1)) for s in (-1, 1)]; P.add(m, (1, .25), ao=.4)
m = Model('whale'); DK = (.035, .045, .055); wp = lambda c: (((.42, .43, .42) if (c.x * 9) % 1 > .3 else (.12, .13, .14)) if c.z < -.55 and c.y > -.5 else DK if fbm(c, 1.2, 3) < .32 else (.09, .1, .11),)
body(m, [(6.6, .0, .1, -.1), (6.4, .7, .35, -.45), (5.2, 1.25, .75, -1.05), (3, 1.6, 1.1, -1.5), (.5, 1.65, 1.2, -1.6), (-2.5, 1.2, .95, -1.05), (-5, .5, .5, -.45), (-6.4, .2, .22, -.18), (-6.8, .0, .02, -.02)], wp, 40, 70, .4)
fin(m, (0, -2.2, .85), (0, -2.9, 1.5), 1.3, .2, .09, DK, .1); [(fin(m, (s * 1.35, 3.1, -.6), (s * 4.6, 1.5, -1.3), 1.3, .3, .14, (.2, .21, .21), .6, .5), fin(m, (0, -6.3, .02), (s * 2.3, -6.9, .1), 1.35, .15, .1, DK, .5), m.add(ball(.07, 10, 8), 'plain', (.01, .01, .01), at=(s * 1.28, 4.9, -.25), rough=.1)) for s in (-1, 1)]
for k in range(46): a = R.uniform(-1, 1); y = R.uniform(4.6, 6.3); m.add(ball(R.uniform(.03, .08), 6, 4), 'barnacle', (.4, .4, .36), at=(a * .9 * (6.7 - y) ** .5, y, .35 + .1 * (6.3 - y) - abs(a) * .2))
P.add(m, (1, .2), ao=1.5)
m = Model('seal'); body(m, [(.86, .0, .3, .24), (.8, .07, .36, .2), (.66, .13, .45, .2), (.45, .15, .42, .1), (.1, .25, .3, -.02), (-.35, .24, .24, -.06), (-.75, .1, .12, -.02), (-.95, .0, .05, .02)], lambda c: ((.16, .15, .14) if fbm(c, 9, 2) > .12 else (.32, .3, .28),), rough=.4)
[(fin(m, (s * .2, .1, .02), (s * .5, -.08, -.04), .22, .06, .025, (.13, .12, .11), .06), fin(m, (s * .04, -.85, .04), (s * .2, -1.15, .06), .14, .1, .02, (.13, .12, .11), .05), m.add(ball(.022, 8, 8), 'plain', (.01, .01, .01), at=(s * .1, .7, .4), rough=.08)) for s in (-1, 1)]; m.add(ball(.02, 8, 6), 'plain', (.01, .01, .01), at=(0, .86, .29)); P.add(m, (1, .3), ao=.4)
def bird(name, back, belly, tip, bill, span=1.0, neck=0):
    m = Model(name); body(m, [(.34 + neck, .0, .03, .0), (.3 + neck, .035, .06, -.02), (.2, .05, .07, -.03), (.02, .075, .07, -.07), (-.18, .05, .05, -.03), (-.34, .055, .03, .015), (-.36, .0, .02, .015)], lambda c: (back if c.z > .02 and c.y < .16 else belly,), 12, 18, .8)
    for s in (-1, 1): fin(m, (s * .04, .08, .04), (s * .62 * span, -.02, .05), .25, .05, .012, back, .1, rough=.9)
    for v in m.bm.verts:
        if abs(v.co.x) > .47 * span: v[m.col] = (*tip, 1)
    m.add(cyl(.016, .07, 6, 0, r1=.004), 'plain', bill, m=T(0, .33 + neck, .015) @ Rot(x=-pi / 2)); P.add(m, (1,), ao=.2)
bird('gull', (.42, .45, .48), (.82, .82, .8), (.05, .05, .05), (.8, .45, .05)); bird('goose', (.16, .12, .09), (.35, .3, .25), (.07, .06, .05), (.04, .04, .04), 1.15, .22); bird('raven', (.02, .02, .025), (.02, .02, .025), (.012, .012, .015), (.02, .02, .02), 1.1)
m = Model('saucer'); ME = (.5, .53, .58)
m.add(lathe(smooth_profile([(0, 1.25), (1.2, 1.15), (2.6, .75), (5.2, .25), (6, 0), (5.3, -.22), (3.4, -.6), (2.2, -.75), (0, -.8)], 7), 80), 'steel', ME, jit=0, rough=1.1); m.add(lathe(smooth_profile([(1.9, .95), (1.75, 1.6), (1.1, 2.15), (0, 2.35)], 6), 48), 'plain', (.25, .8, .9), rough=.1, jit=0, emis=.25); m.add(lathe([(0, -.9), (1.5, -.88), (1.8, -.74)], 48), 'plain', (.3, 1, .75), emis=1, jit=0)
for k in range(24): a = k * pi / 12; m.add(ball(.2, 12, 8), 'plain', ((1, .25, .7), (.2, .9, 1), (1, .8, .2))[k % 3], at=(math.cos(a) * 5.5, math.sin(a) * 5.5, -.12), emis=1, jit=0); m.add(box(2.0, .035, .02, .005, 1), 'steel', (.25, .27, .3), m=Rot(z=a) @ T(3.7, 0, .58) @ Rot(y=.2))
P.add(m, (1, .3), ao=1)
R.seed(6); m = Model('ghost'); W1, W2 = (.2, .24, .22), (.13, .15, .14)  # tall ship, sails in rags
def hu(u, v): t = v; a = u * pi; w = 3.4 * min(1, (1 - t) * 3.2) ** .6 * min(1, .72 + t * 1.4); sh = 1.2 * (2 * t - .9) ** 2 + 2.6 * max(0, .22 - t) * 3; d = 3.4 + sh; c = math.cos(a); s = math.sin(a); return (c * w * (1 - .35 * s ** 3), -13 + 27 * t + 2.2 * t * (1 - s), 3.4 + sh - s ** .75 * (d + 1.6))
m.add(surf(hu, 34, 60, thick=.2), 'wood', W1, paint=lambda c: (tuple(q * (.6 + .5 * (((c.z + 9) * 2.2) % 1 > .12)) for q in (W2 if 2.2 < c.z < 2.8 else W1)),), jit=0); m.add(surf(lambda u, v: ((u - .5) * 6.2 * min(1, (1 - v) * 3.2) ** .6, -12.4 + 25.6 * v, 2.9 + .8 * (2 * v - .9) ** 2), 10, 30), 'wood', W2)
for s in (-1, 1):
    for k in range(9): m.add(box(.12, .75, .6, .04, 1), 'plain', (.35, 1, .75), at=(s * 3.05, -8 + k * 2, 1.7), emis=.55, jit=0)
for y, h in ((-7.5, 15), (0, 19), (7, 16)):
    m.add(tube([(0, y, 1), (.1, y - .2, h)], lambda t: .3 - .16 * t, 12), 'wood', W2)
    for q, w in ((.36, 5.2), (.62, 4.2), (.85, 2.8)):
        z = h * q + 1.6; m.add(tube([(-w, y + .3, z + .15), (0, y + .3, z), (w, y + .3, z - .15)], .1, 8), 'wood', W2); H = h * .24
        def sail(u, v, w=w, z=z, H=H, y=y): x = (u - .5) * 2 * w * .92 * (1 + .12 * v); rag = max(0, fbm((x * .8, y, 0), 1, 3, 4)) * 1.6; return (x, y + .5 + 1.3 * math.sin(v * pi * .9) * (1 - .3 * abs(u - .5) * 2), z - .1 - H * v * (1 - rag * v))
        m.add(surf(sail, 26, 14, thick=.02), 'plain', (.3, .4, .37), rough=1.3, emis=.05, jit=.1)
    for s in (-1, 1): [m.add(tube([(s * (3 - k * .3), y - .8 + k * .5, 3.4), (.05 * s, y - .1, h * .78)], .03, 4), 'plain', (.1, .1, .09)) for k in range(4)]
m.add(tube([(0, 13, 4.6), (0, 20, 7.6)], .2, 10), 'wood', W2)
for x, y, z in ((2.2, -12.6, 6.6), (-2.2, -12.6, 6.6), (0, 14, 6)): lantern(m, (x, y, z), 3.2, (.35, 1, .7))
P.add(m, (.6, .15), ao=3); P.save()
