# Shapes several maps share: the exact ramp curve, barrels, lanterns, logs, beacons, algae and moss.
from lib import *
WOOD, GREY, DARK = (.36, .235, .14), (.27, .245, .21), (.12, .085, .055)
IRON, WHITE, RED, YEL, ORANGE = (.09, .085, .08), (.78, .76, .7), (.55, .045, .03), (.8, .46, .03), (.8, .2, .02)
RAMPS = {'s': (6.5, 4.4, 1.6), 'b': (8.5, 4.4, 2.3), 'x': (9, 6, 2.6)}
def rampz(y, L, h): t = min(max(y / L + .5, 0), 1); return h * (.35 * t + .65 * t * t)
def bend(bm, L, h, top=0):
    """Drapes something lying flat (z = 0 is the surface) over the ramp curve."""
    for v in bm.verts: v.co.z += rampz(v.co.y, L, h) + top
    return bm
def lantern(m, at, s=1.0, glow=(1, .62, .22), metal=(.05, .05, .045)):
    M = T(*at) @ S(s)
    m.add(cyl(.075, .025, 12, .008), 'steel', metal, m=M); m.add(lathe(smooth_profile([(.045, .025), (.062, .07), (.062, .14), (.04, .19)], 4), 12), 'plain', glow, m=M, emis=1, rough=.4, jit=0)
    m.add(cyl(.07, .05, 12, .008, r1=.025), 'steel', metal, m=M @ T(0, 0, .19)); m.add(torus(.045, .006, 12, 5), 'steel', metal, m=M @ T(0, 0, .28) @ Rot(x=pi / 2))
    for i in range(4): a = i * pi / 2 + .4; m.add(cyl(.005, .17, 5, 0), 'steel', metal, m=M @ T(math.cos(a) * .068, math.sin(a) * .068, .025))
def barrel(m, M, r=.29, l=.86, tint=(.05, .12, .2), layer='paintrust'):
    p = [(0, -l / 2), (r * .93, -l / 2), (r, -l / 2 + .02), (r * .96, -l / 2 + .04), (r * .97, -l * .18), (r * 1.03, -l * .165), (r * .97, -l * .15), (r * .97, l * .15), (r * 1.03, l * .165), (r * .97, l * .18), (r * .96, l / 2 - .04), (r, l / 2 - .02), (r * .93, l / 2), (r * .9, l / 2 - .015), (0, l / 2 - .015)]
    m.add(lathe(p, 20), layer, tint, m=M); m.add(cyl(.03, .02, 8, .004), 'steel', IRON, m=M @ T(r * .6, 0, l / 2 - .015))
def bark_log(m, pts, r, layer='bark', tint=(.21, .145, .1), stubs=3, bump=.16, seg=18, end=(.45, .3, .17), seed=None, taper=.85):
    sd = R.random() * 50 if seed is None else seed; m.add(tube(pts, lambda t: r * (1 - (1 - taper) * t), seg, True, bump, 2.6, sd), layer, tint)
    P = [Vector(p) for p in pts]
    for i, a in ((0, 1), (-1, -2)):  # sawn ends with growth rings
        d = (P[i] - P[a]).normalized(); rr = r * (1 if i == 0 else taper) * .93; o = P[i].copy(); M, _ = between(o - d * .05, o + d * .015)
        def rings(c, o=o):
            k = .62 if math.sin((c - o).length * 95) > .3 else 1; return (tuple(q * k for q in end),)
        m.add(cyl(rr, .065, seg, .012), 'wood', end, m=M, paint=rings)
    for _ in range(stubs):
        k = R.uniform(.12, .88) * (len(P) - 1); i = int(k); p = P[i].lerp(P[min(i + 1, len(P) - 1)], k - i); ax = (P[-1] - P[0]).normalized(); d = Vector((R.gauss(0, 1), R.gauss(0, 1), R.gauss(.5, 1))); d = (d - ax * d.dot(ax) + ax * .5).normalized(); l = r * R.uniform(.5, 1.5)
        m.add(tube([p + d * r * .7, p + d * (r + l * .5), p + d * (r + l) + ax * l * .25], lambda t: r * .28 * (1 - .45 * t), 9, True, .2, 6), layer, tint)
def moss(m, z0, z1, tint=(.09, .13, .03), amt=1.0, seed=3, f=1.8):
    """Repaints upward faces of bark, rock and stone with moss."""
    m.bm.normal_update(); L = LAYERS.index('lichen')
    for v in m.bm.verts:
        n = fbm(v.co, f, 3, seed); a = (v.normal.z - .35 + n * 1.1) * amt
        if z0 < v.co.z < z1 and a > .3 and v[m.mat].x in (2, 3, 8): q = v[m.mat]; v[m.mat] = (L, q.y, q.z, q.w); v[m.col] = (*(max(c * (1 + n * .5), 0) for c in tint), 1)
def waterline(m, z=.06, tint=(.05, .06, .025), h=.22, k=.75):
    """Dark algae band where the water sits."""
    for v in m.bm.verts:
        a = min(max((z + h * (.5 + .5 * n3(v.co, 5, 2)) - v.co.z) / .1, 0), 1) * k
        if a > 0: c = v[m.col]; v[m.col] = (c.x * (1 - a) + tint[0] * a, c.y * (1 - a) + tint[1] * a, c.z * (1 - a) + tint[2] * a, 1)
def ladder(m, x, y, z0, z1, w=.42, rot=0, tint=(.6, .62, .62), layer='steel'):
    M = T(x, y, 0) @ Rot(z=rot)
    for sx in (-w / 2, w / 2): m.add(tube([(sx, 0, z0), (sx, 0, z1), (sx, .04, z1 + .12), (sx, .16, z1 + .2), (sx, .28, z1 + .12), (sx, .3, z1 - .02)], .019, 8), layer, tint, m=M)
    for i in range(max(2, int((z1 - z0) / .26))): m.add(tube([(-w / 2, 0, z0 + .1 + i * .26), (w / 2, 0, z0 + .1 + i * .26)], .015, 8), layer, tint, m=M)
def beacon(m, z, r=.09, col=(1, .12, .05), cage=True, x=0, y=0):
    m.add(cyl(r * 1.15, .05, 14, .01), 'steel', IRON, at=(x, y, z)); m.add(lathe(smooth_profile([(r * .9, 0), (r, r * .8), (r * .75, r * 1.7), (0, r * 2)], 4), 14), 'plain', col, at=(x, y, z + .05), emis=1, rough=.3, jit=0)
    if cage:
        for i in range(4): a = i * pi / 2; m.add(tube([(x + math.cos(a) * r * 1.2, y + math.sin(a) * r * 1.2, z + .04), (x + math.cos(a) * r * 1.25, y + math.sin(a) * r * 1.25, z + .05 + r * 1.6), (x, y, z + .08 + r * 2.4)], .007, 5), 'steel', IRON)
def deck(m, L, W, h, layer, tint, paint=None, nx=16, ny=48, thick=.06, inset=0, **k):
    """One smooth sheet lying exactly on the ramp curve."""
    ys = [-L / 2 + L * j / ny for j in range(ny + 1)]
    m.add(surf(lambda u, v: ((u - .5) * (W - inset), -L / 2 + v * L, rampz(-L / 2 + v * L, L, h)), nx, ny), layer, tint, paint=paint, **k)
    m.add(surf(lambda u, v: ((.5 - u) * (W - inset), -L / 2 + v * L, rampz(-L / 2 + v * L, L, h) - thick), nx, ny // 2), layer, tint, **k)
def chevron(c, L, W, period=2.05, w=.42, slope=.9, x=.33): t = c.y / L + .5; return .16 < t < .88 and abs(c.x) < W * x and (t * L - abs(c.x) * slope) % period < w
def edge(L, W, h, sx, off=0, dz=0, n=28, y0=-.5, y1=.5): return [(sx * (W / 2 + off), L * (y0 + (y1 - y0) * i / n), rampz(L * (y0 + (y1 - y0) * i / n), L, h) + dz) for i in range(n + 1)]
def leaf(l, w, bend_=.2, n=3):
    """Double-sided leaf along +y."""
    f = lambda u, v: ((u - .5) * w * math.sin(pi * min(1, .12 + v * .88)) ** .8, v * l, -bend_ * v * v * l + abs(u - .5) * w * .3); bm = surf(f, 2, n); b2 = surf(lambda u, v: Vector(f(1 - u, v)) - Vector((0, 0, .002)), 2, n)
    me = bpy.data.meshes.new('l'); b2.to_mesh(me); bm.from_mesh(me); bpy.data.meshes.remove(me); b2.free(); return bm
def leaves(m, pts, l=.16, w=.07, tint=(.08, .17, .03), var=.5):
    for p, d in pts:
        q = Vector(d).to_track_quat('Y', 'Z').to_matrix().to_4x4(); k = 1 + R.uniform(-var, var); m.add(leaf(l * R.uniform(.7, 1.3), w * R.uniform(.7, 1.2), .3, 2), 'plain', (tint[0] * k, tint[1] * k, tint[2] * k), m=T(*p) @ q @ Rot(y=R.uniform(-1, 1)), jit=.1)
def ivy(m, path, spread=.18, n=60, l=.13):
    P = [Vector(p) for p in path]; m.add(tube(path, .018, 5, True, .2, 6), 'bark', (.12, .1, .06)); pts = []
    for _ in range(n):
        k = R.random() * (len(P) - 1); i = int(k); p = P[i].lerp(P[i + 1], k - i); o = Vector((R.gauss(0, spread), R.gauss(0, spread), R.gauss(0, spread * .7))); out = Vector((p.x, p.y, 0)).normalized() if p.xy.length > .1 else Vector((0, 0, 1)); pts.append((p + o * .8 + out * .05, (o + out * .7 + Vector((0, 0, -.35))).normalized()))
    leaves(m, pts, l, l * .75)
def strata(layers, seed=0):
    """Colour by height for layered sandstone."""
    r = random.Random(seed); cols = [layers[r.randrange(len(layers))] for _ in range(60)]
    def f(c): z = c.z * 4.2 + fbm(c, .6, 3, seed) * 1.2 + 20; i = int(z); k = min(1, (z - i) * 5); a, b = cols[i % 60], cols[(i + 1) % 60]; return (tuple(x * (.92 + .16 * n3(c, 3, seed)) for x in (a if k >= 1 else tuple(p * k + q * (1 - k) for p, q in zip(a, cols[(i - 1) % 60])))),)
    return f
def chevrons(m, L, W, h, layer, tint, period=2.05, w=.3, slope=.72, half=.31, top=None, lift=.006, ragged=0, nu=3, nv=14, **k):
    """Crisp arrows laid on the deck as their own thin strips. They point up the ramp, the way the rider goes. `ragged` frays the edges of old paint."""
    y = -L / 2 + L * .2; H = half * W; top = top or (lambda x, y: rampz(y, L, h))
    while y < L * .36:
        for s in (-1, 1):
            def f(u, v, s=s, y=y): x = v * H; e = ragged * (abs(2 * u - 1) ** 3) * fbm((s * x * 5, y * 3 + u * 2, 0), 1, 3, 7); yy = y + (H / 2 - x) * slope + (u - .5) * w * (1 + e); return (s * x, yy, top(s * x, yy) + lift)
            m.add(surf(f if s > 0 else (lambda u, v: f(1 - u, v)), nu, nv), layer, tint, jit=0, **k)
        y += period
