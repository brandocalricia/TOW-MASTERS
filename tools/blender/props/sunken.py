# Sunken City: marble, terracotta, ivy.
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from common import *
from shipkit import letters
P = Pack('sunken.bin'); MARB, OLD, TERRA = (.62, .57, .48), (.45, .41, .34), (.5, .19, .09)
def weather(m, seed, z0=.95):
    """Old limestone: a black-green tide band with a ragged top, grey runs below every ledge, pale worn edges."""
    m.bm.normal_update(); st = LAYERS.index('stone')
    for v in m.bm.verts:
        if int(v[m.mat].x + .5) != st or v.co.z < -1.2: continue
        c = v[m.col]; q = (c.x, c.y, c.z); run = max(0, fbm((v.co.x * 2.6, v.co.y * 2.6, v.co.z * .28), 1, 3, seed)); k = .75 * min(1, run * 1.7) * (1 - abs(v.normal.z)); q = tuple(a * (1 - k) + b * k for a, b in zip(q, (.17, .165, .14)))
        e = z0 + .5 * fbm((v.co.x * 1.5, v.co.y * 1.5, 0), 1, 3, seed + 4); k = min(1, max(0, (e - v.co.z) / .22)) * .93; q = tuple(a * (1 - k) + b * k for a, b in zip(q, (.022, .034, .02))); v[m.col] = (*q, 1)
def chip(m, amt=.03, f=2.4, seed=1):
    for v in m.bm.verts: g = fbm(v.co, f, 3, seed); v.co += v.co.normalized() * (-max(0, g - .15) * amt * 3)
for i in range(3):
    R.seed(i + 2); m = Model(f'solid_column_{i}'); top = (4.9, 3.6, 5.0)[i]; n = 60
    def shaft(z0, z1, r0=.66, r1=.56, brk=None, i=i):
        Z_ = [z0 + (z1 - z0) * q / 12 for q in range(13)] + [q + d for q in (1.32, 2.2, 3.05, 3.8) for d in (-.03, -.012, .012, .03) if z0 + .1 < q < z1 - .3]; Z_.sort()
        def f(u, v): a = u * 2 * pi; fl = 1 - .055 * abs(math.sin(a * 10)) ** .6; z = Z_[round(v * (len(Z_) - 1))]; v = (z - z0) / (z1 - z0); jt = min(abs(z - q) for q in (1.32, 2.2, 3.05, 3.8)); fl -= .035 * (jt < .013) + .07 * max(0, fbm((math.cos(a) * 2, math.sin(a) * 2, z * 1.3), 1.4, 3, i + 6) - .32) * 3; z -= (max(0, .5 + .9 * fbm((math.cos(a), math.sin(a), 0), 1.2, 2, i)) * v ** 6 * brk) if brk else 0; r = (r0 + (r1 - r0) * (z - .4) / 4.4) * fl; return (math.cos(a) * r, math.sin(a) * r, z)
        m.add(surf(f, n, len(Z_) - 1, True), 'stone', MARB, jit=0, paint=lambda c: (tuple(q * (1 + .22 * n3((0, 0, sum(c.z > e for e in (1.32, 2.2, 3.05, 3.8)) * 3.1), 1, i)) for q in MARB),))
    m.add(box(1.75, 1.75, .3, .04, 3), 'stone', OLD, at=(0, 0, .06)); m.add(box(1.9, 1.9, 3, .05, 2), 'stone', OLD, at=(0, 0, -1.6)); m.add(torus(.66, .13, 40, 10), 'stone', MARB, at=(0, 0, .32)); m.add(torus(.63, .08, 40, 8), 'stone', MARB, at=(0, 0, .48))
    if i == 0:
        shaft(.5, 4.2); m.add(lathe(smooth_profile([(.55, 4.15), (.6, 4.22), (.56, 4.28), (.72, 4.5), (.86, 4.62)], 5), 40), 'stone', MARB); m.add(box(1.75, 1.75, .2, .03, 2), 'stone', MARB, at=(0, 0, 4.72))
        for sx in (-1, 1):
            for sy in (-1, 1): m.add(tube([(sx * .8 + .16 * (1 - k / 20) * math.cos(k * .55), sy * .78, 4.45 + .16 * (1 - k / 20) * math.sin(k * .55)) for k in range(20)], .05, 8), 'stone', MARB)
        ivy(m, [(math.cos(t) * .72, math.sin(t) * .72, .3 + t * .62) for t in [k * .35 for k in range(18)]], .16, 130)
    elif i == 1:
        shaft(.5, top, brk=.7); m.add(lathe([(.0, 3.05), (.4, 3.1), (.56, 3.0)], 40), 'stone', OLD); m.add(tube([(1.15, -.7, .05), (.5, 1.1, .3)], .5, 28), 'stone', MARB); ivy(m, [(math.cos(t + 2) * .74, math.sin(t + 2) * .74, 3.3 - t * .5) for t in [k * .35 for k in range(17)]], .2, 120)
    else:
        shaft(.5, 2.5, brk=.0001); q = Model('x')
        m.add(cyl(.6, .06, 40, .02), 'stone', OLD, at=(0, 0, 2.48)); M = T(.09, .05, 0) @ Rot(z=.4) @ Rot(x=.035)
        def f2(u, v): a = u * 2 * pi; r = (.61 - .06 * v) * (1 - .055 * abs(math.sin(a * 10)) ** .6); return (math.cos(a) * r, math.sin(a) * r, 2.53 + 1.75 * v)
        m.add(surf(f2, n, 14, True), 'stone', MARB, m=M, jit=0); m.add(box(2.6, .8, .5, .04, 2), 'stone', OLD, at=(.35, 0, 4.55), rot=(.03, .05, .1)); m.add(box(2.75, .95, .12, .03, 2), 'stone', MARB, at=(.35, 0, 4.86), rot=(.03, .05, .1)); ivy(m, [(-.8 + k * .14, -.45 + .06 * math.sin(k), 4.85 - .05 * k + (0 if k < 9 else -(k - 9) * .22)) for k in range(17)], .2, 150)
    chip(m, .02); moss(m, .1, 6, (.08, .12, .03), .8, i, 1.6); weather(m, i, .8); P.add(m, (1, .14), tri=True, ao=1.6)
for i in range(3):  # robed figures, weathered beyond recognition
    R.seed(i + 9); m = Model(f'solid_statue_{i}'); m.add(box(1.7, 1.7, 1.1, .06, 3), 'stone', OLD, at=(0, 0, .35)); m.add(box(1.9, 1.9, .16, .04, 2), 'stone', MARB, at=(0, 0, .9)); m.add(box(2.0, 2.0, 2.6, .05, 2), 'stone', OLD, at=(0, 0, -1.4))
    prof = smooth_profile([(.62, .98), (.58, 1.2), (.46, 1.7), (.4, 2.1), (.36, 2.35), (.42, 2.7), (.46, 2.95), (.4, 3.12), (.17, 3.22), (.13, 3.32)], 7); sway = (.12, -.1, .05)[i]
    def robe(u, v):
        k = min(len(prof) - 1.001, v * (len(prof) - 1)); j = int(k); r, z = [a + (b - a) * (k - j) for a, b in zip(prof[j], prof[j + 1])]; a = u * 2 * pi; low = max(0, min(1, (2.9 - z) / 1.6)); fold = (.09 * abs(math.sin(a * 6 + 2.2 * fbm((math.cos(a), math.sin(a), z * .5), .8, 2, i)))) * low + .035 * math.sin(a * 2 + z * 7 + i) * (z > 2.1) * (z < 3.0); rx, ry = r * (1.12 if z > 2.4 else 1) + fold, r * (.72 if z > 2.4 else .86) + fold; s = sway * math.sin((z - 1) * 1.4); return (math.cos(a) * rx + s, math.sin(a) * ry, z)
    m.add(surf(robe, 100, 62, True), 'stone', MARB, jit=0); hx = sway * math.sin(2.4 * 1.4)
    if i != 1:  # hooded head
        m.add(ball(.2, 28, 20), 'stone', MARB, m=T(hx, -.03, 3.5) @ S(.85, 1, 1.18), jit=0); m.add(surf(lambda u, v: (hx + math.cos((u * 1.5 - .25) * pi) * (.245 - .02 * v) * (1 + .35 * (1 - v) ** 3), .05 + math.sin((u * 1.5 - .25) * pi) * (.27) * (1 + .4 * (1 - v) ** 3) , 3.16 + .62 * v - .0), 26, 14, thick=.035), 'stone', MARB, jit=0); m.add(ball(.25, 24, 14), 'stone', MARB, m=T(hx, .06, 3.66) @ S(1, 1.08, .75), jit=0); m.add(ball(.035, 8, 8), 'stone', MARB, m=T(hx, -.235, 3.48) @ S(.8, 1.2, 1.8))
    def arm(p, r=.115): m.add(tube(p, lambda t: r * (1 - .35 * t) * (1 + .12 * math.sin(t * 40)), 18, True, .06), 'stone', MARB)
    if i == 0: arm([(.4, 0, 2.95), (.58, -.12, 2.55), (.42, -.42, 2.3), (.1, -.5, 2.4)]); arm([(-.4, 0, 2.95), (-.72, -.1, 3.15), (-.86, -.18, 3.6), (-.84, -.2, 3.95)]); m.add(lathe(smooth_profile([(.0, 0), (.1, .02), (.16, .12), (.17, .16)], 4), 20), 'stone', MARB, at=(-.84, -.2, 3.95)); lantern(m, (-.84, -.2, 3.98), 1.3, (.35, .9, 1))
    if i == 1: arm([(.4, 0, 2.95), (.62, -.05, 2.6), (.6, -.1, 2.35)]); arm([(-.4, 0, 2.95), (-.55, -.2, 2.55), (-.3, -.45, 2.42)]); m.add(lathe(smooth_profile([(0, -.3), (.13, -.27), (.2, 0), (.09, .2), (.13, .28)], 5), 24), 'stone', MARB, at=(-.05, -.5, 2.42))
    if i == 2: arm([(.4, 0, 2.95), (.5, -.3, 2.62), (.05, -.45, 2.72)]); arm([(-.4, 0, 2.95), (-.5, -.3, 2.6), (-.05, -.48, 2.66)]); m.add(tube([(.02, -.5, 1.0), (.0, -.5, 3.75)], .04, 10), 'stone', MARB)
    ivy(m, [(math.cos(t) * (.95 - t * .09), math.sin(t) * (.95 - t * .09), .5 + t * .36) for t in [k * .35 for k in range(16)]], .16, 90); chip(m, .012); moss(m, .1, 6, (.08, .12, .03), .75, i + 3, 1.6); weather(m, i + 9, .42)
    [m.add(letters(('NERISSA', 'THALOS', 'MIRENA')[i], .27, 1.1, 0, 0), 'stone', (.07, .065, .055), m=Rot(z=q * pi / 2) @ T(0, -.857, .62), jit=0) for q in range(4)]
    P.add(m, (1, .12), tri=True, ao=1.6)
for i in range(3):  # drowned trees
    R.seed(i + 40); m = Model(f'solid_tree_{i}'); tips = []
    def grow(p, d, r, l, dep):
        q = [Vector(p)]; dd = Vector(d)
        for k in range(4): dd = (dd + Vector((R.gauss(0, .16), R.gauss(0, .16), .06))).normalized(); q.append(q[-1] + dd * l / 4)
        m.add(tube(q, lambda t: r * (1 - .38 * t), max(5, int(16 * r / .4) + 4), True, .14, 2), 'bark', (.17, .13, .095))
        if dep == 0 or r < .035: tips.extend((q[k], dd) for k in (2, 3, 4)); return
        for _ in range(3 if dep > 1 else 2): a = R.uniform(0, 2 * pi); side = dd.orthogonal().normalized(); side.rotate(Matrix.Rotation(a, 3, dd)); grow(q[-1] if R.random() < .7 else q[3], (dd + side * R.uniform(.5, 1.0)).normalized(), r * .6, l * .72, dep - 1)
    grow((0, 0, -2.5), (.05, 0, 1), .5, 4.6, 0) ; tips.clear(); 
    for k in range(4): a = k * pi / 2 + i; grow((0, 0, 1.75), (math.cos(a) * .75, math.sin(a) * .75, .95), .22, 1.5, 3)
    for k in range(7): a = k * .9; b = a + .25 * math.sin(k * 5); m.add(tube([(math.cos(a) * .1, math.sin(a) * .1, 1.75), (math.cos(a) * .27, math.sin(a) * .27, 1.1), (math.cos(a) * .43, math.sin(a) * .43, .55), (math.cos(b) * .7, math.sin(b) * .7, .12), (math.cos(b) * .98, math.sin(b) * .98, -.45), (math.cos(b) * 1.15, math.sin(b) * 1.15, -1.3)], lambda t: .06 + .15 * math.sin(pi * min(1, .12 + t * .8)), 8, False, .22, 2.5), 'bark', (.15, .12, .09))
    m.add(surf(lambda u, v: (.04 + math.cos(u * 2 * pi) * (.3 + .13 * math.sin(pi * v) + .05 * fbm((math.cos(u * 2 * pi), math.sin(u * 2 * pi), v * 2), 1.5, 3, i)), math.sin(u * 2 * pi) * (.3 + .13 * math.sin(pi * v) + .05 * fbm((math.cos(u * 2 * pi), math.sin(u * 2 * pi), v * 2), 1.5, 3, i)), 1.05 + 1.35 * v), 18, 9, True), 'bark', (.17, .13, .095)); pts = []
    if i != 2:
        for p, d in tips:
            for _ in range(4): o = Vector((R.gauss(0, 1), R.gauss(0, 1), R.gauss(.1, .8))); pts.append((p + o * .24, (o.normalized() + Vector((0, 0, -.2))).normalized()))
        leaves(m, pts, .33, .17, ((.09, .17, .035), (.3, .15, .03))[i], .45)
    else:
        for p, d in tips[::2]: m.add(tube([p + Vector((.03 * math.sin(k * 2), 0, -k * .22)) for k in range(5)], lambda t: .03 * (1 - t) + .008, 5, True, .5, 9), 'lichen', (.2, .25, .14))
    moss(m, .2, 3, (.08, .13, .03), .8, i); waterline(m, .15); P.add(m, (1, .22), ao=1.5)
for size, (L, W, h) in RAMPS.items():
    for var in (0, 1):  # worn processional stairs: every nosing sits on the ride line
        R.seed(var + 5); m = Model(f'ramp_stairs_{size}{var}'); n = round(L / .27)
        cuts = [-W / 2, R.uniform(-.8, -.2), R.uniform(.4, 1.1), W / 2]
        for k in range(n):
            y0, y1 = -L / 2 + L * k / n, -L / 2 + L * (k + 1) / n; z0, z1 = rampz(y0, L, h), rampz(y1, L, h)
            if k % 3 == 0: cuts = [-W / 2, R.uniform(-W * .3, -W * .05), R.uniform(W * .1, W * .32), W / 2]
            for a, b in zip(cuts, cuts[1:]):
                bm = box(b - a - .008, y1 - y0 + .05, .3, .022, 1); d = -R.uniform(0, .012)
                bmesh.ops.subdivide_edges(bm, edges=[e for e in bm.edges if abs(e.verts[0].co.x - e.verts[1].co.x) > .4], cuts=5)
                for v in bm.verts:
                    c = v.co; c.x += (a + b) / 2; c.y += (y0 + y1) / 2; t = (c.y - y0) / (y1 - y0); c.z += (z0 + z1) / 2 - .15 + d + (z1 - z0) * (t - .5) * .55
                    c.z -= .02 * math.exp(-(c.x / (W * .28)) ** 2) * (c.z > (z0 + z1) / 2 - .1)
                def pc(c, k=k): return ((.62, .1, .05) if fbm(c, 3, 3, var) > -.2 and k >= n - 2 else (None),)
                m.add(bm, 'stone', tuple(q * R.uniform(.85, 1.12) for q in (MARB if var == 0 else OLD)), paint=pc, jit=.03)
        def tread(x, y, n=n): k = min(n - 1, max(0, int((y / L + .5) * n))); a, b = rampz(-L / 2 + L * k / n, L, h), rampz(-L / 2 + L * (k + 1) / n, L, h); return (a + b) / 2 + (b - a) * ((y / L + .5) * n - k - .5) * .55 - .02 * math.exp(-(x / (W * .28)) ** 2)
        chevrons(m, L, W, h, 'stone', (.035, .24, .33), top=tread, lift=.009, ragged=.9, nu=6, nv=26)
        m.add(surf(lambda u, v: ((u - .5) * W * .98, (v - .5) * L * .99, rampz((v - .5) * L, L, h) - .12), 4, 20), 'stone', OLD)
        for sx in (-1, 1):  # side walls and end piers
            bm = surf(lambda u, v, sx=sx: (sx * (W / 2 + .03 + .03 * n3((u * 3, v * 9, sx), 1)), (v - .5) * L, rampz((v - .5) * L, L, h) * (1 - (u if sx < 0 else 1 - u)) - (u if sx < 0 else 1 - u) * 2.5 - .02), 16, 24); m.add(bm, 'stone', OLD, jit=0)
            m.add(surf(lambda u, v, sx=sx: (sx * (W / 2 + .08) + math.cos(u * 2 * pi) * .12, (v - .5) * L * .98, rampz((v - .5) * L * .98, L, h) - .07 + math.sin(u * 2 * pi) * .08), 10, 30, True), 'stone', MARB)
            m.add(box(.42, .42, h + 2.6, .03, 2), 'stone', MARB, at=(sx * (W / 2 + .16), L / 2 - .22, (h - 2.6) / 2 + .03)); m.add(box(.5, .5, .09, .02, 2), 'stone', MARB, at=(sx * (W / 2 + .16), L / 2 - .22, h + .06)); lantern(m, (sx * (W / 2 + .16), L / 2 - .22, h + .1), 1.3)
            ivy(m, [(sx * (W / 2 + .14 + .05 * math.sin(k)), L * (.42 - k * .05), max(.05, rampz(L * (.42 - k * .05), L, h) - .02 - .05 * (k % 3))) for k in range(13)], .13, 110)
        m.add(surf(lambda u, v: ((.5 - u) * W, L / 2 + .02 + .03 * n3((u * 8, v * 8, 1), 1), h - .05 - v * (h + 2)), 16, 14), 'stone', OLD, jit=0); moss(m, .1, 4, (.08, .13, .03), .3, var, 1.3); waterline(m, .1); P.add(m, (1, .16), tri=True, ao=1.4)
for var in range(3):  # a drowned roof ridge
    R.seed(var); m = Model(f'rail_roof_m{var}'); L = 4; n = 12
    for k in range(n):
        y = -L / 2 + (k + .5) * L / n; bm = surf(lambda u, v: (math.cos(u * pi) * (.15 + .012 * v), (v - .5) * L / n * 1.12, math.sin(u * pi) * (.13 + .01 * v) - .145), 10, 3, thick=.018); m.add(bm, 'stone', tuple(q * R.uniform(.75, 1.2) for q in TERRA), at=(0, y, -.0))
    for s in (-1, 1):
        for r in range(5):
            for k in range(9):
                if R.random() < .07 and r > 1: continue
                y = -L / 2 + (k + .5) * L / 9; x = .16 + r * .3; q = tuple(c * R.uniform(.65, 1.25) for c in TERRA)
                bm = surf(lambda u, v: ((v - .5) * .37, (u - .5) * L / 9 * 1.06, .045 * math.cos((u - .5) * 2 * pi) - .02 * v), 8, 2, thick=.016); m.add(bm, 'stone', q, m=Rot(z=0 if s > 0 else pi) @ T(x + .12, 0, -.2 - (x + .12) * .62) @ T(0, y if s > 0 else -y, 0) @ Rot(y=.555))
        m.add(prism([(-L / 2, -.2), (L / 2, -.2), (L / 2, -.25), (-L / 2, -.25)], .05, 0), 'wood', DARK, at=(s * .1, 0, 0)); m.add(surf(lambda u, v, s=s: (s * (.12 + 1.6 * (u if s > 0 else 1 - u)), (v - .5) * L, -.3 - (u if s > 0 else 1 - u) * 1.0), 3, 3), 'wood', DARK)
    m.add(box(2.7, L * .99, 2.4, .02), 'stone', (.5, .42, .3), at=(0, 0, -2.45)); moss(m, -.9, -.12, (.08, .13, .03), .3, var, 1.2)
    if var == 1: ivy(m, [(.2 + k * .1, -1 + k * .12, -.28 - k * .062) for k in range(12)], .18, 110)
    P.add(m, (1, .2))
m = Model('rail_roof_e0'); m.add(prism([(-1.45, -1.15), (0, -.16), (1.45, -1.15), (1.35, -3.6), (-1.35, -3.6)], .3, .03, 2), 'stone', (.55, .47, .34), m=T(0, .12, 0) @ Rot(z=pi / 2)); m.add(ball(.13, 18, 12), 'stone', MARB, at=(0, .14, -.13)); m.add(torus(.34, .06, 24, 8), 'stone', MARB, at=(0, .27, -1.05), rot=(pi / 2, 0, 0)); P.add(m, (1, .4), tri=True)
m = Model('item_sunken'); m.add(lathe(smooth_profile([(.0, -.58), (.12, -.57), (.09, -.5), (.27, -.2), (.31, .08), (.2, .28), (.09, .36), (.085, .48), (.15, .56), (.12, .57)], 7), 36), 'steel', (.9, .55, .2), jit=0, rough=1.2, paint=lambda c: ((.03, .03, .04),) if (-.02 < c.z < .16 and (math.atan2(c.y, c.x) * 4 + c.z * 12) % 1.57 < .8) or .24 < c.z < .28 or -.3 < c.z < -.26 else (None,))
for s in (-1, 1): m.add(tube([(s * .09, 0, .5), (s * .27, 0, .5), (s * .32, 0, .3), (s * .24, 0, .2)], .028, 8), 'steel', (.9, .55, .2), jit=0)
P.add(m, (1, .5)); P.save()
