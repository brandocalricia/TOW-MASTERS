# Built things: beams, trusses, railings, windows, doors, ship hulls, fenders, bollards, pipes, lamps. Everything has bevels, joints and fixings.
from common import *
import lib as _lib
_tube, _box, _cyl, _split = tube, box, cyl, _lib.split
def tube(pts, r, seg=10, *a, **k):
    """Thin things need few sides and no inner rings."""
    q = r if not callable(r) else r(.3); seg = min(seg, 5 if q < .02 else 6 if q < .04 else 8 if q < .075 else 12); _lib.split = _split if q > .12 or k.get('bump') else (lambda P, step=.4: P)
    try: return _tube(pts, r, seg, *a, **k)
    finally: _lib.split = _split
def box(sx, sy, sz, b=.012, seg=2):
    big = max(sx, sy, sz); small = sorted((sx, sy, sz))[1]
    if big > 1.2 and small > .5: return _box(sx, sy, sz, b, seg)
    bm = bmesh.new(); bmesh.ops.create_cube(bm, size=1); bmesh.ops.scale(bm, vec=(sx, sy, sz), verts=bm.verts)  # no inner points
    if b > .001 and min(sx, sy, sz) > .025: bmesh.ops.bevel(bm, geom=bm.edges[:], offset=min(b, min(sx, sy, sz) * .3), segments=1 if small < .35 else seg, profile=.6, affect='EDGES', clamp_overlap=True)
    return bm
def cyl(r, h, seg=24, b=.01, *a, **k): return _cyl(r, h, min(seg, 8 if r < .05 else 14 if r < .16 else 24), b if r > .04 else 0, *a, **k)
STEEL, DARKST, CONC, RUBBER, GLASS, YELLOW = (.32, .34, .36), (.1, .11, .125), (.34, .335, .32), (.035, .035, .038), (.05, .09, .12), (.82, .47, .03)
def sm(a, b, x): t = min(max((x - a) / (b - a), 0), 1); return t * t * (3 - 2 * t)
def mix(a, b, k): return tuple(p * (1 - k) + q * k for p, q in zip(a, b))
def along(a, b, up=(0, 0, 1)):
    """Matrix with +y from a to b (its middle at the origin) and +z as near to `up` as it can be."""
    a, b = Vector(a), Vector(b); y = (b - a).normalized(); u = Vector(up); u = Vector((1, 0, 0)) if abs(y.dot(u)) > .97 else u; x = y.cross(u).normalized(); z = x.cross(y); M = Matrix((x, y, z)).transposed().to_4x4(); M.translation = (a + b) / 2; return M, (b - a).length
def beam(m, a, b, w=.3, h=.4, t=.05, layer='plain', tint=STEEL, up=(0, 0, 1), plates=True, **k):
    """I beam with end plates."""
    M, L = along(a, b, up)
    for s in (-1, 1): m.add(box(w, L, t, .008, 1), layer, tint, m=M @ T(0, 0, s * (h - t) / 2), **k)
    m.add(box(t * .7, L, h - t, .004, 1), layer, tint, m=M, **k)
    if plates: [m.add(box(w * 1.06, .03, h * 1.04, .006, 1), layer, tint, m=M @ T(0, s * L / 2, 0), **k) for s in (-1, 1)]
def tubebeam(m, a, b, w, h, layer='plain', tint=STEEL, bays=2.0, up=(0, 0, 1), bolts=True, **k):
    """Box girder with flanged joints."""
    M, L = along(a, b, up); n = max(1, round(L / bays)); m.add(box(w, L, h, min(w, h) * .07, 2), layer, tint, m=M, **k)
    for i in range(n + 1):
        y = -L / 2 + L * i / n; m.add(box(w + .07, .05, h + .07, .01, 1), layer, tint, m=M @ T(0, y, 0), **k)
        if bolts and 0 < i < n: [m.add(bolt(.026, .02), 'steel', IRON, m=M @ T(sx * (w / 2 + .035), y + sy * .055, z * h * .34) @ Rot(y=sx * pi / 2)) for sx in (-1, 1) for sy in (-1, 1) for z in (-1, 0, 1)]
def truss(m, a, b, w=.8, h=.8, r=.045, bays=None, layer='plain', tint=STEEL, up=(0, 0, 1), seg=8):
    """Square lattice: four chords with crossed bracing."""
    M, L = along(a, b, up); n = bays or max(2, round(L / w)); C = [Vector((sx * w / 2, 0, sz * h / 2)) for sx, sz in ((-1, -1), (1, -1), (1, 1), (-1, 1))]; P = lambda c, y: M @ (c + Vector((0, y, 0)))
    for c in C: m.add(tube([P(c, -L / 2), P(c, L / 2)], r, seg), layer, tint)
    for i in range(n + 1):
        y = -L / 2 + L * i / n
        for q in range(4):
            m.add(tube([P(C[q], y), P(C[(q + 1) % 4], y)], r * .62, 6), layer, tint)
            if i < n: m.add(tube([P(C[(q + i) % 2 and (q + 1) % 4 or q], y) if False else P(C[q if i % 2 else (q + 1) % 4], y), P(C[(q + 1) % 4 if i % 2 else q], y + L / n)], r * .62, 6), layer, tint)
def railing(m, pts, h=1.0, gap=1.4, r=.024, layer='plain', tint=YELLOW, mid=2, kick=True):
    P = [Vector(p) for p in pts]; Z = Vector((0, 0, 1))
    for k in range(mid + 1): m.add(tube([p + Z * h * (1 - k / (mid + 1)) for p in P], r if k == 0 else r * .75, 8), layer, tint)
    for a, b in zip(P, P[1:]):
        n = max(1, round((b - a).length / gap))
        for i in range(n + 1): p = a.lerp(b, i / n); m.add(tube([p, p + Z * h], r, 8), layer, tint); m.add(cyl(r * 2.3, .02, 8, .004), layer, tint, at=tuple(p))
        if kick: M, L = along(a, b); m.add(box(.012, L, .11, .003, 1), layer, tint, m=M @ T(0, 0, .07))
def window(m, M, w, h, glow=None, glass=GLASS, frame=DARKST, bars=(1, 0), depth=.06, layer='steel'):
    """In the xz plane of M, looking along -y: sunk glass, frame, bars and a sill."""
    m.add(box(w, .02, h, .002, 1), 'plain', glow or glass, m=M @ T(0, depth * .3, 0), emis=.6 if glow else 0, rough=.12, jit=0)
    for s in (-1, 1): m.add(box(.055, depth, h + .11, .01, 2), layer, frame, m=M @ T(s * (w / 2 + .027), -depth * .15, 0)); m.add(box(w, depth, .055, .01, 2), layer, frame, m=M @ T(0, -depth * .15, s * (h / 2 + .027)))
    for i in range(bars[0]): m.add(box(.03, depth * .7, h, .006, 1), layer, frame, m=M @ T(-w / 2 + w * (i + 1) / (bars[0] + 1), -.005, 0))
    for i in range(bars[1]): m.add(box(w, depth * .7, .03, .006, 1), layer, frame, m=M @ T(0, -.005, -h / 2 + h * (i + 1) / (bars[1] + 1)))
    m.add(box(w + .2, .13, .035, .008, 1), layer, frame, m=M @ T(0, -.06, -h / 2 - .07))
def door(m, M, w=.8, h=1.9, tint=(.2, .25, .28), layer='plain'):
    m.add(box(w + .14, .08, h + .12, .015, 2), layer, tuple(c * .6 for c in tint), m=M @ T(0, .02, h / 2)); m.add(box(w, .07, h, .02, 2), layer, tint, m=M @ T(0, -.02, h / 2)); [m.add(box(w * .74, .02, h * .36, .015, 2), layer, tuple(c * 1.12 for c in tint), m=M @ T(0, -.06, h * z)) for z in (.27, .73)]
    m.add(tube([(w * .38, -.06, h * .5), (w * .38, -.12, h * .5), (w * .22, -.12, h * .5)], .014, 6), 'steel', STEEL, m=M); [m.add(cyl(.022, .14, 8, .004), 'steel', IRON, m=M @ T(-w / 2 - .01, -.05, h * z)) for z in (.15, .5, .85)]
def panels(m, M, W, H, nx, nz, t=.1, gap=.018, layer='stone', tint=CONC, holes=True, jit=.09):
    """A wall cast or clad in panels: each one its own piece, with open joints and tie holes. In the xz plane of M, face to -y."""
    w, h = W / nx, H / nz
    for i in range(nx):
        for j in range(nz):
            Q = M @ T(-W / 2 + w * (i + .5), 0, h * (j + .5)); m.add(box(w - gap, t, h - gap, .012, 1), layer, tint, m=Q, jit=jit)
            if holes: [m.add(cyl(.035, .012, 10, 0), 'plain', (.05, .05, .05), m=Q @ T(sx * w * .3, -t / 2 - .004, sz * h * .28) @ Rot(x=pi / 2)) for sx in (-1, 1) for sz in (-1, 1)]
def tyre(m, M, r=.42, w=.24): m.add(lathe(smooth_profile([(r * .58, -w * .42), (r * .8, -w * .5), (r * .98, -w * .4), (r, 0), (r * .98, w * .4), (r * .8, w * .5), (r * .58, w * .42)], 2), 20), 'tread', RUBBER, m=M, rough=1.2)
def fender(m, x, y, z, face, r=.42, drop=1.2):
    """Old tyre on two chains against a quay; face = direction it looks to (radians)."""
    M = T(x, y, z) @ Rot(z=face); tyre(m, M @ T(.13, 0, 0) @ Rot(y=pi / 2), r)
    for s in (-1, 1): chain(m, M @ Vector((.05, s * r * .5, drop)), M @ Vector((.12, s * r * .55, r * .72)))
def chain(m, a, b, r=.016, link=.13, layer='rust', tint=(.16, .1, .07)):
    a, b = Vector(a), Vector(b); L = (b - a).length; n = max(2, int(L / link)); Q = (b - a).normalized().to_track_quat('Y', 'Z').to_matrix().to_4x4()
    for i in range(n): m.add(tube([(math.cos(t) * link * .28, math.sin(t) * link * .62, 0) for t in [2 * pi * k / 6 for k in range(7)]], r, 4, False), layer, tint, m=Matrix.Translation(a.lerp(b, (i + .5) / n)) @ Q @ Rot(y=(i % 2) * pi / 2))
def bollard(m, x, y, z, s=1.0, tint=(.75, .43, .03)): m.add(lathe(smooth_profile([(.3, 0), (.3, .05), (.2, .09), (.15, .3), (.2, .42), (.26, .47), (.24, .56), (.1, .6), (0, .6)], 3), 22), 'plain', tint, m=T(x, y, z) @ S(s)); [m.add(bolt(.03, .03), 'steel', IRON, m=T(x, y, z) @ S(s) @ T(.25 * math.cos(a), .25 * math.sin(a), .045)) for a in [i * pi / 3 for i in range(6)]]
def pipe(m, pts, r=.09, layer='plain', tint=STEEL, flanges=True, clamps=0):
    m.add(tube(pts, r, 12), layer, tint); P = [Vector(p) for p in pts]
    if flanges:
        for a, b in ((P[0], P[1]), (P[-1], P[-2])): M, _ = between(a, a + (b - a).normalized() * .05); m.add(cyl(r * 1.6, .05, 14, .008), layer, tint, m=M); [m.add(bolt(.018, .07), 'steel', IRON, m=M @ T(r * 1.32 * math.cos(q), r * 1.32 * math.sin(q), 0)) for q in [i * pi / 3 for i in range(6)]]
def floodlight(m, at, look, s=1.0, glow=(1, .86, .62)):
    M = T(*at) @ Vector(look).to_track_quat('-Y', 'Z').to_matrix().to_4x4() @ S(s); m.add(box(.42, .16, .3, .03, 2), 'steel', DARKST, m=M); m.add(box(.36, .02, .24, .01, 1), 'plain', glow, m=M @ T(0, -.085, 0), emis=1, jit=0); [m.add(box(.4, .05, .012, .003, 1), 'steel', DARKST, m=M @ T(0, .1, -.1 + k * .05)) for k in range(5)]; m.add(tube([(-.25, 0, 0), (-.25, .1, -.24), (.25, .1, -.24), (.25, 0, 0)], .016, 6), 'steel', IRON, m=M)
def neon(m, pts, col, r=.045, off=(0, 0, 0), pins=True, **k):
    """Bent glass tube with its dark end caps and standoffs. off = the way back to the wall."""
    m.add(tube(pts, r, 10), 'plain', col, emis=1, jit=0, **k); P = [Vector(p) for p in pts]; o = Vector(off)
    for a, b in ((P[0], P[1]), (P[-1], P[-2])): M, _ = between(a - (b - a).normalized() * .02, a + (b - a).normalized() * .1); m.add(cyl(r * 1.25, .12, 10, .01), 'plain', (.04, .04, .045), m=M)
    if pins and o.length > .01:
        L = 0; last = -1
        for a, b in zip(P, P[1:]):
            L += (b - a).length
            if L - last > .7: last = L; m.add(tube([b, b + o], r * .3, 5), 'steel', STEEL)
def grating(m, M, w, l, tint=DARKST, step=.11): [m.add(box(.012, l, .04, .002, 1), 'steel', tint, m=M @ T(-w / 2 + step * i, 0, 0)) for i in range(int(w / step) + 1)]; [m.add(box(w, .012, .03, .002, 1), 'steel', tint, m=M @ T(0, -l / 2 + .45 * i, 0)) for i in range(int(l / .45) + 1)]; [m.add(box(.03, l, .07, .004, 1), 'steel', tint, m=M @ T(s * w / 2, 0, 0)) for s in (-1, 1)]
def hull(m, M, L, B, D, draft, top, low, boot=(.75, .73, .68), nu=76, nv=34, flare=.34, sheer=.13, stern=.72, plates=(9, 6), rust=.6, seed=1):
    """Ship's hull, bow to -x, waterline at z = 0: flared bow with a raked stem, rounded bilge, plates with seams and slight dents, rust runs, boot stripe.
    Returns deck(t) -> (x, half width, z) for t from stern 0 to bow 1."""
    def beam_(t): return B / 2 * (stern + (1 - stern) * sm(0, .3, t)) * max(0, 1 - max(0, (t - .56) / .44) ** 2.3)
    def deckz(t): return D - draft + D * sheer * (2.6 * max(0, t - .42) ** 1.7 + .5 * max(0, .25 - t) ** 1.2)
    def pt(t, v, s, inn=0):  # v 0 keel .. 1 deck edge
        w = beam_(t); full = 1 - sm(.55, 1, t); p = 3.6 * full + 1.25 * (1 - full); q = min(1, v / .62); y = w * (1 - (1 - q) ** p) ** (1 / max(p * .62, 1.05)); kz = -draft + draft * 1.15 * max(0, (t - .9) / .1) ** 2 + draft * .5 * max(0, (.12 - t) / .12) ** 2; dz = deckz(t); z = kz + (dz - kz) * v
        lift = sm(.45, 1, v) * sm(.5, .95, t); y = y * (1 + flare * lift) + .03 * B * lift * 0; x = L / 2 - L * t - L * .085 * sm(.72, 1, t) * v ** 1.3 + L * .02 * (1 - v) * sm(.2, 0, t); return Vector((x, s * max(0, y - inn), z))
    def skin(s):
        def f(u, v):
            p = pt(u, v, s); a, b = u * plates[0] * 2, v * plates[1]; da, db = abs(a - round(a)), abs(b - round(b)); dent = .012 * B / 4 * math.sin((a % 1) * pi) ** 2 * math.sin((b % 1) * pi) ** 2; seam = .006 * (da < .05 or db < .05); p.y -= s * (dent - seam); return p
        return surf(f if s > 0 else (lambda u, v: f(1 - u, v)), nu, nv)
    r0 = random.Random(seed)
    def paint(c):
        c = M.inverted() @ c; run = fbm((c.x * 2.3, c.y * .4, c.z * .16), 1, 4, seed); band = .045 * (D + draft); base = low if c.z < -.02 else boot if c.z < band else top; k = sm(.16, .5, run + .24 * sm(1.2, .1, abs(c.z - (D - draft) * .82)) - (1 - rust) * .4); b = mix(base, tuple(q * .72 for q in base), .5 + n3((round(c.x / L * plates[0] * 2) * 3.3, round(c.z * 1.6), seed), 1)); return (mix(b, (.23, .085, .035), k * .85), 'rust' if k > .74 else 'plain')
    for s in (-1, 1): m.add(skin(s), 'plain', top, m=M, paint=paint, jit=0)
    m.add(surf(lambda u, v: Vector((pt(0, v, 1).x, (1 - 2 * u) * pt(0, v, 1).y, pt(0, v, 1).z)), 18, nv), 'plain', top, m=M, paint=paint, jit=0)  # transom
    edge_ = [pt(i / 60, 1, 1) for i in range(61)]
    for s in (-1, 1): m.add(tube([Vector((p.x, s * p.y, p.z)) for p in edge_], .05 * B / 4 + .02, 8), 'plain', mix(top, (.8, .8, .78), .5), m=M); m.add(tube([pt(.02 + .9 * i / 50, .8, s) + Vector((0, s * .02, 0)) for i in range(51)], .055 * B / 4 + .02, 8), 'plain', RUBBER, m=M)
    return lambda t: (pt(t, 1, 1).x, pt(t, 1, 1).y, pt(t, 1, 1).z), pt
def deckplate(m, M, dk, drop, layer='wood', tint=(.32, .23, .15), n=40, t0=0, t1=.97): m.add(surf(lambda u, v: (lambda q: Vector((q[0], (2 * u - 1) * max(0, q[1] - .04), q[2] - drop)))(dk(t0 + (t1 - t0) * (1 - v))), 14, n), layer, tint, m=M)
def anchor(m, M, s=1.0): m.add(tube([(0, 0, .1), (0, 0, 1.0)], .05, 8), 'rust', (.12, .1, .09), m=M @ S(s)); m.add(torus(.09, .025, 14, 6), 'rust', (.12, .1, .09), m=M @ S(s) @ T(0, 0, 1.08) @ Rot(x=pi / 2)); m.add(tube([(-.42, 0, .38), (-.34, 0, .12), (0, 0, 0), (.34, 0, .12), (.42, 0, .38)], lambda t: .045 + .035 * (1 - abs(2 * t - 1)), 8), 'rust', (.12, .1, .09), m=M @ S(s))
def grime(m, z0, h=1.2, k=.55, tint=(.055, .05, .04), f=1.4, seed=4):
    """Dirt creeping up from a floor or a waterline, and thin runs below edges."""
    for v in m.bm.verts:
        if v[m.mat].y > .05: continue
        a = k * sm(h, 0, v.co.z - z0 + h * .5 * fbm((v.co.x, v.co.y, v.co.z * .5), f, 3, seed)) + .22 * sm(.1, .5, fbm((v.co.x * 3, v.co.y * 3, v.co.z * .3), 1, 3, seed + 2)); a = min(a, .85); c = v[m.col]; v[m.col] = (*mix((c.x, c.y, c.z), tint, a), 1)
