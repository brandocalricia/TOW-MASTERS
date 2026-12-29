# Neon's suspension bridge. x = across the river, y = along it, z = up from the water. Nothing below 14 m may enter |x| < 14.6.
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from hard import *
_b = box
def box(x, y, z, b=.01, seg=1): return _b(x, y, z, b if min(x, y, z) > .45 else 0, seg if min(x, y, z) > 1 else 1)  # seen from 15 m and more: small bevels only cost
def lump(x, y, z, b=.1, seg=2):
    """Cast or pressed block without inner points."""
    bm = bmesh.new(); bmesh.ops.create_cube(bm, size=1); bmesh.ops.scale(bm, vec=(x, y, z), verts=bm.verts); bmesh.ops.bevel(bm, geom=bm.edges[:], offset=b, segments=seg, profile=.6, affect='EDGES', clamp_overlap=True); return bm
def rope(pts, r, seg):
    """The points are close enough for the curve: no extra rings."""
    import lib; q = lib.split; lib.split = lambda P, step=.4: P
    try: return lib.tube(pts, r, seg)
    finally: lib.split = q
P = Pack('show_neon.bin')
class Far(Model):
    """The bridge as seen from more than 140 m: only parts thicker than about two hands, and the lights."""
    def add(s, bm, *a, **k):
        d = sorted(max(v.co[i] for v in bm.verts) - min(v.co[i] for v in bm.verts) for i in range(3))
        if d[1] < .3 and not k.get('emis'): bm.free(); return s
        if not k.get('emis'): bmesh.ops.dissolve_limit(bm, angle_limit=.2, verts=bm.verts[:], edges=bm.edges[:]); bmesh.ops.triangulate(bm, faces=bm.faces[:])
        return super().add(bm, *a, **k)
for far in (0, 1):
    R.seed(3); m = (Far if far else Model)('bridge_far' if far else 'bridge'); ST, DK, CY, MA, AM = (.085, .125, .175), (.06, .085, .12), (.05, .8, 1), (1, .06, .5), (1, .5, .1); Z = 27.0; CB = (.36, .38, .41)
    def leg(x, y, z0, z1, w, d, s):
        """Built-up steel column: a box with angles on its corners, splice bands with bolts, stiffeners between."""
        h = z1 - z0; m.add(box(w, d, h, .06, 1), 'plain', ST, at=(x, y, (z0 + z1) / 2), rough=.8)
        for a in (-1, 1):
            for b in (-1, 1): m.add(box(.34, .34, h, .04, 1), 'plain', DK, at=(x + a * (w / 2 - .1), y + b * (d / 2 - .1), (z0 + z1) / 2))
        n = round(h / 4.6)
        for i in range(n + 1):
            z = z0 + h * i / n; m.add(box(w + .22, d + .22, .5 if i % 2 == 0 else .26, .03, 1), 'plain', DK, at=(x, y, z));
            if i % 2 == 0 and z < 16: [m.add(cyl(.06, .05, 6, 0), 'steel', (.3, .32, .34), m=T(x - s * (w / 2 + .11), y - d / 2 + d * (k + .5) / 6, z) @ Rot(y=-s * pi / 2)) for k in range(6)]
            if i < n: [m.add(box(.06, .1, h / n - .4, .01, 1), 'plain', ST, at=(x - s * (w / 2 + .03), y + q * d * .2, z + h / n / 2)) for q in (-1, 1)]; [m.add(box(.1, .06, h / n - .4, .01, 1), 'plain', ST, at=(x + q * w * .2, y + b * (d / 2 + .03), z + h / n / 2)) for q in (-1, 1) for b in (-1, 1)]
    def member(a, b, w, h, **k): M, L = along(a, b, (0, 1, 0)); m.add(box(w, L, h, .03, 1), 'plain', ST, m=M, **k)
    for s in (-1, 1):
        X = s * 25
        for y in (-6.5, 6.5):
            leg(X, y, 1.2, 26, 3.0, 2.4, s); leg(X, y, 26, 71.4, 2.4, 1.95, s)
            m.add(box(5.4, 4.8, 3.2, .3, 3), 'stone', (.33, .325, .31), at=(X, y, -.6)); m.add(box(4.6, 4.0, .5, .12, 2), 'stone', (.38, .375, .36), at=(X, y, 1.2)); [m.add(cyl(.09, .28, 8, 0), 'steel', IRON, at=(X + q * 1.75, y + r * 1.45, 1.42)) for q in (-1, 0, 1) for r in (-1, 1)]
            for q in range(5): m.add(cyl(.24, 5.2, 14, .04, r1=.2, z0=-2.6), 'wood', (.13, .1, .075), at=(X - s * 3.05, y - 2.0 + q, 0))  # timber fender piles towards the boats
            for z in (.75, 1.9): m.add(box(.22, 4.9, .3, .03, 1), 'wood', (.17, .13, .09), at=(X - s * 2.82, y, z)); m.add(box(.06, 4.8, .14, .01, 1), 'plain', YELLOW, at=(X - s * 3.32, y, z))
            for q in (-1, 1): neon(m, [(X - s * 1.72, y + q * .92, 2.2), (X - s * 1.72, y + q * .92, 25.4)], CY, .075, (0, 0, 0))
            m.add(lathe([(1.0, 71.3), (1.0, 71.8), (.55, 72.2), (.5, 73.2), (0, 73.3)], 16), 'plain', DK, at=(X, y, 0)); m.add(tube([(X, y, 73), (X, y, 77)], .09, 8), 'steel', IRON); beacon(m, 76.9, .32, (1, .08, .05), True, X, y); beacon(m, 26.6, .2, (1, .08, .05), True, X - s * 1.75, y)
            m.add(tube([(X + s * 1.75, y - .24, 2), (X + s * 1.75, y - .24, 71)], .035, 6), 'plain', DK); m.add(tube([(X + s * 1.75, y + .24, 2), (X + s * 1.75, y + .24, 71)], .035, 6), 'plain', DK)
        for z, h in ((20.6, 2.4), (45.6, 2.0), (68, 2.4)):  # portal struts: plate girders with stiffeners and curved knees
            beam(m, (X, -5.6, z), (X, 5.6, z), 1.5, h, .12, 'plain', ST); [m.add(box(1.3, .08, h - .3, .01, 1), 'plain', DK, at=(X, -4.8 + k * 1.2, z)) for k in range(9)]
            for q in (-1, 1): m.add(prism([(q * 5.4, z - h / 2), (q * 5.4, z - h / 2 - 2.4), (q * 4.7, z - h / 2 - 1.1), (q * 3.2, z - h / 2 - .25), (q * 2.6, z - h / 2)][::q], .34, .02, 1), 'plain', DK, at=(X, 0, 0))
        for z0, z1 in ((29.4, 44.2), (47.4, 66.2)):
            for q in (-1, 1): member((X + q * .3, -5.4 * q, z0), (X + q * .3, 5.4 * q, z1), .5, .6)
            m.add(box(1.3, 1.7, 1.7, .05, 2), 'plain', DK, at=(X, 0, (z0 + z1) / 2))
            for y in (-5.5, 5.5): m.add(box(1.25, .14, 1.5, .03, 1), 'plain', DK, at=(X, y, z0)); m.add(box(1.25, .14, 1.5, .03, 1), 'plain', DK, at=(X, y, z1))
        for x in (50, 66, 82):  # piers on the quay: cast in lifts, a hammerhead, bearings
            for y in (-5, 5): [m.add(lump(2.3, 2.3, 4.05, .14), 'stone', (.33, .33, .325), at=(s * x, y, .4 + k * 4.12), jit=.07) for k in range(5)]
            m.add(prism([(-6.9, 21.0), (6.9, 21.0), (6.9, 22.6), (-6.9, 22.6)], 2.9, .15, 2), 'stone', (.36, .36, .35), at=(s * x, 0, 0)); [m.add(box(1.0, 1.0, .5, .04, 1), 'steel', IRON, at=(s * x, y, 22.8)) for y in (-6.3, 6.3)]; neon(m, [(s * x - s * 1.2, -5, 2), (s * x - s * 1.2, -5, 19.5)], CY, .05, (s * .05, 0, 0), emis=None) if False else m.add(tube([(s * x - s * 1.2, -5, 2), (s * x - s * 1.2, -5, 19.5)], .05, 8), 'plain', CY, emis=.7, jit=0)
        [m.add(lump(15 - .25 * (k % 2), 17 - .25 * (k % 2), 4.2, .2, 2), 'stone', (.29, .29, .295), at=(s * 100, 0, -.8 + k * 4.2), jit=.06) for k in range(8)]; m.add(lump(15.9, 17.9, 1.3, .25, 2), 'stone', (.37, .37, .365), at=(s * 100, 0, 31.4)); m.add(box(.2, 11, .3, .05, 1), 'plain', MA, at=(s * 92.3, 0, 29), emis=.9, jit=0)
    for y in (-6.5, 6.5):
        o = 1 if y > 0 else -1; main = [(x, y, 32 + 39 * (x / 25) ** 2 * .97) for x in [-25 + 50 * k / 40 for k in range(41)]]
        def cable(pts, hang):
            m.add(rope(pts, .4, 12), 'plain', CB, rough=.7); m.add(tube([Vector(p) + Vector((0, 0, .47)) for p in pts], .05, 6), 'plain', MA, emis=.9, jit=0)
            for k in hang:
                p = Vector(pts[k]); t = (Vector(pts[k + 1]) - Vector(pts[k - 1])).normalized(); M, _ = between(p - t * .3, p + t * .3); m.add(cyl(.5, .6, 12, 0), 'plain', DK, m=M); [m.add(tube([p + Vector((q, 0, 0)), (p.x + q, y, Z + .6)], .05, 6), 'steel', (.42, .44, .46)) for q in (0,)]; m.add(box(.5, .3, .5, .04, 1), 'plain', DK, at=(p.x, y, Z + .75))
        cable(main, range(1, 40, 2)); [cable([(s * (25 + 70 * k / 24), y, 71 - 44 * (k / 24) ** .8) for k in range(25)], range(2, 22, 2)) for s in (-1, 1)]
        # ---- stiffening truss: box chords, posts and diagonals with gusset plates
        for z, h in ((Z, .8), (Z - 4.2, .6)): m.add(box(190, .55, h, .05, 1), 'plain', ST, at=(0, y, z)); m.add(box(190, .7, .07, .015, 1), 'plain', DK, at=(0, y, z + h / 2)); m.add(box(190, .7, .07, .015, 1), 'plain', DK, at=(0, y, z - h / 2))
        for k in range(48):
            x = -94 + k * 4; member((x, y, Z - 3.9), (x + 2, y, Z - .4), .34, .3); member((x + 2, y, Z - .4), (x + 4, y, Z - 3.9), .34, .3); m.add(box(.18, .3, 3.6, .02, 1), 'plain', ST, at=(x + 2, y, Z - 2.1))
            for q, z in ((x, Z - 3.75), (x + 2, Z - .6)): m.add(box(1.25, .44, .62, .05, 1), 'plain', DK, at=(q, y, z))
        m.add(tube([(x, y + o * .42, Z + .1) for x in range(-95, 96, 10)], .06, 6), 'plain', CY, emis=1, jit=0)
        railing(m, [(-95, y + o * .3, Z + .42), (0, y + o * .3, Z + .42), (95, y + o * .3, Z + .42)], 1.2, 8.0, .05, 'plain', DK, 2, False)
        for k in range(12): x = -88 + k * 16; m.add(tube([(x, y + o * .1, Z + .4), (x, y + o * .1, Z + 7), (x, y - o * .5, Z + 8), (x, y - o * 2.2, Z + 8.3)], .07, 8), 'plain', DK); m.add(box(.3, .9, .14, .04, 2), 'plain', DK, at=(x, y - o * 2.4, Z + 8.3)); m.add(box(.22, .75, .03, .01, 1), 'plain', (1, .82, .55), at=(x, y - o * 2.4, Z + 8.21), emis=1, jit=0)
    # ---- the deck from below, which is what a rider sees: slab, stringers, cross girders, wind bracing, pipes, a catwalk and lamps
    m.add(box(190, 12.9, .34, .04, 1), 'plain', (.07, .07, .075), at=(0, 0, Z + .25)); m.add(box(190, 12.2, .02, .001, 1), 'plain', (.045, .045, .05), at=(0, 0, Z + .44)); [m.add(box(190, .28, .55, .03, 1), 'plain', ST, at=(0, y, Z - .2)) for y in (-4.4, -2.2, 0, 2.2, 4.4)]
    for k in range(48):
        x = -94 + k * 4; m.add(box(.34, 12.4, .9, .02, 1), 'plain', ST, at=(x, 0, Z - .75)); m.add(box(.42, 12.4, .46, .02, 1), 'plain', DK, at=(x, 0, Z - 4.15))
        member((x, -6.2 * (-1) ** k, Z - 4.1), (x + 4, 6.2 * (-1) ** k, Z - 4.1), .34, .34)
        if k % 2 == 0: m.add(box(.62, 1.5, .16, .04, 2), 'plain', DK, at=(x, 0, Z - 1.35)); m.add(box(.48, 1.35, .04, .01, 1), 'plain', AM, at=(x, 0, Z - 1.44), emis=.6, jit=0)
    m.add(box(60, 1.0, .06), 'steel', DARKST, at=(0, 3.3, Z - 3.85)); [railing(m, [(-30, y, Z - 3.8), (30, y, Z - 3.8)], 1.0, 4.0, .035, 'plain', YELLOW, 1, False) for y in (2.8, 3.8)]; [m.add(tube([(-95, y, Z - 1.1), (95, y, Z - 1.1)], r, 10), 'plain', c) for y, r, c in ((-3.3, .2, (.3, .32, .33)), (-2.75, .11, (.45, .07, .05)), (-3.75, .09, (.32, .28, .1)))]; 0
    for k in range(20):  # traffic
        x = -90 + k * 9.4; y = R.choice((-3, 3)); d = 1 if y > 0 else -1; c = R.choice(((.1, .1, .12), (.4, .05, .04), (.5, .5, .5), (.6, .45, .05))); m.add(lump(4.3, 1.8, .7, .18, 2), 'plain', c, at=(x, y, Z + .98), rough=.3); m.add(lump(2.3, 1.6, .62, .24, 2), 'plain', (.03, .04, .05), at=(x - .15 * d, y, Z + 1.55), rough=.12); [m.add(cyl(.33, .24, 10, 0), 'plain', RUBBER, m=T(x + a * 1.35, y + b * .82, Z + .76) @ Rot(x=b * -pi / 2)) for a in (-1, 1) for b in (-1, 1)]
        m.add(box(.06, 1.45, .14, .03, 1), 'plain', (1, .9, .7), at=(x + 2.15 * d, y, Z + 1.05), emis=1, jit=0); m.add(box(.06, 1.45, .1, .03, 1), 'plain', (1, .04, .02), at=(x - 2.15 * d, y, Z + 1.05), emis=1, jit=0)
    grime(m, .4, 2.4, .45); waterline(m, .5, (.045, .055, .025), .8, .85)
    bad = sum(1 for v in m.bm.verts if abs(v.co.x) < 14.6 and .2 < v.co.z < 13.5); print('CLEAR' if not bad else f'BLOCKED {bad}', flush=True); P.add(m, (1,), ao=3, sharp=.6)
P.save()
