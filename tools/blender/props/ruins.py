# The ruins of the Sunken City: towers, walls, aqueduct, columns and a rotunda, laid course by course on the joints of ashlar.py.
# blender --background --factory-startup --python tools/blender/props/ruins.py [-- piece,piece]     -> ruins.bin (then tools/pack-props.ts)
# Author space as in lib.py: x along the wall, y forward (the game's -z), z up. Wall planes, heights and origins are those of the first version.
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from shipkit import *
from shipkit import _strip
from ashlar import TILE, N, joints
C0 = TILE / N; STONE = (.52, .485, .39); PALE = (.60, .565, .47); DARK = (.38, .36, .29)
FAR = False  # the light build for the distance: same stones from the same dice, but plain boxes, a course in one face, round columns
class Ruin(Machine):
    """Two surfaces: a = masonry picture, uv in metres of the picture; t = dressed stone (tiling)."""
    def a(s, bm, tint=STONE, m=None, wear=.6, jit=.04): return s.p(bm, tint, rough=.9, wear=wear, m=m, jit=jit)
    def d(s, bm, tint=PALE, m=None, wear=1.0, layer='stone', jit=.06, **k): return s.t(bm, layer, tint, m=m, wear=wear, jit=jit, **k)
    def done(s, old):
        for f in s.bm.faces:
            if len(f.verts) == 3 and f.calc_area() < 1e-6 and all(l[s.uv].uv.length < 1e-6 for l in f.loops): continue
            k = [math.floor(min(l[s.uv].uv[i] for l in f.loops) / TILE) * TILE for i in (0, 1)] if f.verts[0][s.mat].w > 1 else [math.floor(min(l[s.uv].uv[i] for l in f.loops)) for i in (0, 1)]  # both surfaces repeat, so every face may sit near zero
            for l in f.loops: l[s.uv].uv -= Vector(k)
        a = [round(min(v.co[i] for v in s.bm.verts), 2) for i in range(3)]; b = [round(max(v.co[i] for v in s.bm.verts), 2) for i in range(3)]; print('BOX', s.name, a, b, 'old', old); return s
def quads(Q, uv):
    """Loose faces from lists of points, uv(point) in metres."""
    bm = bmesh.new(); L = bm.loops.layers.uv.new('uv'); vm = {}
    def v(p): k = tuple(round(c, 4) for c in p); return vm.setdefault(k, None) or vm.__setitem__(k, bm.verts.new(p)) or vm[k]
    for ps in Q:
        vs = []
        for p in ps:
            q = v(p)
            if q not in vs: vs.append(q)
        if len(vs) < 3: continue
        try: f = bm.faces.new(vs)
        except ValueError: continue
        for l in f.loops: l[L].uv = uv(l.vert.co)
    return bm
def hewn(w, d, h, r, bev=.05, rough=.03):
    """One loose block: worn edges, a knocked-off corner, no two alike."""
    bm = bmesh.new(); bmesh.ops.create_cube(bm, size=1); bmesh.ops.scale(bm, vec=(w, d, h), verts=bm.verts); vs = list(bm.verts)
    for v in vs: v.co += Vector((r.uniform(-1, 1), r.uniform(-1, 1), r.uniform(-1, 1))) * rough
    if r.random() < .55: v = r.choice([q for q in vs if q.co.z > 0]); v.co -= Vector((math.copysign(w, v.co.x) * r.uniform(.08, .22), math.copysign(d, v.co.y) * r.uniform(.04, .16), h * r.uniform(.12, .4)))
    if FAR: return bm
    bmesh.ops.bevel(bm, geom=bm.edges[:], offset=min(bev, min(w, d, h) * .3), segments=1, profile=.6, affect='EDGES', clamp_overlap=True); return bm
def bare(bm, *hidden):
    """Far build: a box without the sides nobody sees."""
    if FAR: bm.normal_update(); bmesh.ops.delete(bm, geom=[f for f in bm.faces if any(f.normal.dot(Vector(h)) > .8 for h in hidden)], context='FACES_ONLY')
    return bm
def laid(m, M, bm, at, uv, tint):
    """Puts a block in the wall: its faces to the front and back continue the masonry picture, the others are bare stone."""
    bmesh.ops.translate(bm, vec=at, verts=bm.verts); bm.normal_update(); A, B = [], []
    for f in bm.faces: (A if abs(f.normal.y) > .85 else B).append([tuple(v.co) for v in f.verts])
    m.a(quads(A, uv), tint, m=M); m.d(quads(B, lambda c: (c.x + c.y * .7, c.z + c.y * .7)), tint, m=M)
def masonry(m, M, L, T, top, holes=(), sc=1.25, seed=1, z0=-4.1, miss=.05, out=.05, ends=(True, True), tint=STONE, vous=True, flat=False):
    """A wall in the xz plane, centred on y = 0. top(x) = its height there; holes = (middle, half width, sill, springing) with a round arch above. sc = size of the stones."""
    r = random.Random(seed); C = C0 * sc; sh = r.randrange(40); so = r.random() * TILE; uv = lambda c: ((c.x) / sc + so, c.z / sc + sh * C0); j0 = math.floor(z0 / C); grid = {}; Q, S_, tops, tall = [], [], [], []
    def spans(j):
        """Stones of a course: joints of the picture inside the wall."""
        J = joints((-(j + sh) - 1) % N); o = [-L / 2]
        for k in range(math.floor((-L / 2 / sc + so) / TILE) - 1, math.ceil((L / 2 / sc + so) / TILE) + 1):
            for q in J:
                x = (q + k * TILE - so) * sc
                if -L / 2 + .3 * sc < x < L / 2 - .3 * sc: o.append(x)
        return sorted(o) + [L / 2]
    hi = max(top(-L / 2 + L * i / 60) for i in range(61)); jn = math.ceil(hi / C)
    roof = lambda h, x: h[3] + math.sqrt(max(0, h[1] ** 2 - (x - h[0]) ** 2))
    for j in range(j0, jn):
        a = max(z0, j * C); b = (j + 1) * C; X = spans(j) if j >= 0 else [-L / 2 + L * i / max(2, round(L / 4)) for i in range(max(2, round(L / 4)) + 1)]; row = []
        for x0, x1 in zip(X, X[1:]):
            mid = (x0 + x1) / 2
            if b > top(mid) + C * .35: continue
            under = grid[j - 1][2] if j > j0 else None; held = 1 if under is None else sum(max(0, min(x1, c[1]) - max(x0, c[0])) for c in under) / (x1 - x0)
            if j > 0 and held < .55 and not any(x1 > h[0] - h[1] - .8 * sc and x0 < h[0] + h[1] + .8 * sc and h[3] - C < a < h[3] + h[1] + C * 1.5 for h in holes): continue  # nothing to stand on
            q = [h for h in holes if x1 > h[0] - h[1] and x0 < h[0] + h[1] and b > h[2] and a < h[3] + h[1]]
            if any(x0 >= h[0] - h[1] - .02 and x1 <= h[0] + h[1] + .02 and a >= h[2] - .02 and b <= min(roof(h, x0 + .02), roof(h, x1 - .02)) for h in q): continue
            near = any(abs(mid - h[0]) < h[1] + (x1 - x0) and h[2] - C < b and a < h[3] + h[1] + C for h in holes); d = [0, 0]
            if j > 0 and not near and not q:
                for s in (0, 1): k = r.random(); d[s] = -r.uniform(.22, .5) * T / 1.1 if k < miss else r.uniform(.035, .09) if k > 1 - out else 0
            row.append([x0, x1, d, q])
        grid[j] = (a, b, row)
    def over(row, x0, x1):
        """Free stretches of x0..x1 that no stone of the row covers."""
        o = [(x0, x1)]
        for c in row: o = [w for p, q in o for w in ((p, min(q, c[0])), (max(p, c[1]), q)) if w[1] - w[0] > .02]
        return o
    for j, (a, b, row) in grid.items():
        up = grid.get(j + 1, (0, 0, []))[2]; run = [None, None]
        def flush(s):
            if not run[s]: return
            x0, x1, o = run[s]; run[s] = None; low = next((w for w in tall if w[2] == o and abs(w[0] - x0) < .02 and abs(w[1] - x1) < .02 and abs(w[4] - a) < .01), None)
            if low: low[4] = b
            else: tall.append([x0, x1, o, a, b])
        def far_run(s, x0, x1, y):
            if run[s] and abs(run[s][1] - x0) < .02: run[s][1] = x1
            else: flush(s); run[s] = [x0, x1, y]
        for i, (x0, x1, d, q) in enumerate(row):
            open_ = over(up, x0, x1) if not q else []; lone = sum(w[1] - w[0] for w in open_) > (x1 - x0) * .7
            sideL = (i == 0 or row[i - 1][1] < x0 - .02) and not q; sideR = (i == len(row) - 1 or row[i + 1][0] > x1 + .02) and not q; inner = lambda x: any(abs(abs(x - h[0]) - h[1]) < .3 * sc + .02 and h[2] - .02 <= (a + b) / 2 <= h[3] + h[1] for h in holes)
            if j > 0 and lone and not flat:  # nothing on top: a real block, some of them knocked about
                if r.random() < .12: tops.append((x0, x1, a)); S_.append([(x0, -T / 2, a), (x1, -T / 2, a), (x1, T / 2, a), (x0, T / 2, a)]); continue
                h = (b - a) * r.choice((1, 1, 1, .8, .55)); bm = hewn(x1 - x0 - .02, T + r.uniform(-.02, .05), h, r, .06 * sc, .03 * sc); bmesh.ops.rotate(bm, matrix=Euler((r.uniform(-.02, .02), r.uniform(-.03, .03), r.uniform(-.05, .05))).to_matrix(), verts=bm.verts); laid(m, M, bm, ((x0 + x1) / 2, 0, a + h / 2), uv, tint); continue
            for s, y in ((0, -T / 2), (1, T / 2)):
                if FAR: d[s] = 0
                if FAR and not q: far_run(s, x0, x1, y); continue
                o = y - d[s] if s == 0 else y + d[s]; P = [(x0, x1)]
                if q:  # cut round the openings
                    xs = sorted({x0, x1, *[x for h in q for x in (h[0] - h[1], h[0] + h[1]) if x0 < x < x1], *[h[0] + h[1] * math.cos(pi * k / 10) for h in q for k in ((0, 2, 5, 8, 10) if FAR else range(11)) if x0 < h[0] + h[1] * math.cos(pi * k / 10) < x1]})
                    for u, w in zip(xs, xs[1:]):
                        h = next((h for h in q if h[0] - h[1] - 1e-4 <= u and w <= h[0] + h[1] + 1e-4), None)
                        if not h and FAR: far_run(s, u, w, y); continue
                        if not h: Q.append([(u, o, a), (w, o, a), (w, o, b), (u, o, b)]); continue
                        if a < h[2]: Q.append([(u, o, a), (w, o, a), (w, o, min(b, h[2])), (u, o, min(b, h[2]))])
                        ra, rb = min(max(a, roof(h, u)), b), min(max(a, roof(h, w)), b)
                        if b - min(ra, rb) > .01: Q.append([(u, o, ra), (w, o, rb), (w, o, b), (u, o, b)])
                else: n = max(1, round((x1 - x0) / 3)); Q += [[(x0 + (x1 - x0) * k / n, o, a), (x0 + (x1 - x0) * (k + 1) / n, o, a), (x0 + (x1 - x0) * (k + 1) / n, o, b), (x0 + (x1 - x0) * k / n, o, b)] for k in range(n)]
                if d[s] < -.02 or d[s] > .02 and not FAR: S_ += [[(x0, y, z), (x1, y, z), (x1, o, z), (x0, o, z)] for z in (a, b)] + [[(x, y, a), (x, o, a), (x, o, b), (x, y, b)] for x in (x0, x1)]
            for u, w in open_: S_.append([(u, -T / 2, b), (w, -T / 2, b), (w, T / 2, b), (u, T / 2, b)])
            if sideL and not inner(x0) and (x0 > -L / 2 + .02 or ends[0] is True or (ends[0] and b > ends[0])): S_.append([(x0, -T / 2, a), (x0, T / 2, a), (x0, T / 2, b), (x0, -T / 2, b)])
            if sideR and not inner(x1) and (x1 < L / 2 - .02 or ends[1] is True or (ends[1] and b > ends[1])): S_.append([(x1, -T / 2, a), (x1, T / 2, a), (x1, T / 2, b), (x1, -T / 2, b)])
        flush(0); flush(1)
    Q += [[(x0, o, a), (x1, o, a), (x1, o, b), (x0, o, b)] for x0, x1, o, a, b in tall]
    if FAR:
        up_, rest = {}, []
        for q in S_:
            x0 = q[0][0]
            if all(abs(p[0] - x0) < 1e-6 for p in q) and abs(q[0][1] + T / 2) < 1e-6 and abs(q[1][1] - T / 2) < 1e-6:
                w = up_.setdefault(round(x0, 2), [])
                if w and abs(w[-1][1] - q[0][2]) < .01: w[-1][1] = q[2][2]
                else: w.append([q[0][2], q[2][2]])
            else: rest.append(q)
        S_ = rest + [[(x, -T / 2, a), (x, T / 2, a), (x, T / 2, b), (x, -T / 2, b)] for x, w in up_.items() for a, b in w]
    m.a(facing(quads([q for q in Q], uv), lambda c: (0, c.y, 0)), tint, m=M); side = quads(S_, lambda c: ((c.x + c.y) / sc + so, (c.z + c.y * .35) / sc)); bmesh.ops.recalc_face_normals(side, faces=side.faces); m.d(side, tint, m=M, wear=.3)
    for h in holes: arch(m, M, h, T, sc, r, tint, vous)
    return grid
def arch(m, M, h, T, sc, r, tint=STONE, vous=True, ring_=None):
    """Lining of an opening: jambs on the courses of the wall, wedge stones round the arch with a bigger one on top, and a sill."""
    x, w, s, z = h; t = ring_ or min(.62 * sc, w * .5); n = max(5, round(pi * (w + t / 2) / (.55 * sc))); n += 1 - n % 2; e = .05 * sc; Y = T / 2 + e; F, G = [], []
    for g in (-1, 1): k = max(1, round((z - s) / 2.4)); F += [[(x + g * w, -T / 2, s + (z - s) * i / k), (x + g * w, T / 2, s + (z - s) * i / k), (x + g * w, T / 2, s + (z - s) * (i + 1) / k), (x + g * w, -T / 2, s + (z - s) * (i + 1) / k)] for i in range(k)]
    bm = quads(F, lambda c: (c.y / sc, c.z / sc)); m.a(facing(bm, lambda c: (x - c.x, 0, 0)), tint, m=M)
    P = lambda a, q, y: (x + q * math.cos(a), y, z + q * math.sin(a))
    if FAR:
        for i in range(n): r.random(); r.random()
        O = []; K = 8 if w > 2 else 6
        for i in range(K): a0, a1 = pi * i / K, pi * (i + 1) / K; O += [[P(a0, w, g * Y), P(a1, w, g * Y), P(a1, w + t, g * Y), P(a0, w + t, g * Y)] for g in (-1, 1)] + [[P(a0, w, -Y), P(a1, w, -Y), P(a1, w, Y), P(a0, w, Y)]]
        bm = quads(O, lambda v: (v.x + v.y * .6, v.z + v.y * .4)); bm.normal_update()
        for f in bm.faces:
            c = f.calc_center_median(); out = Vector((0, c.y, 0)) if abs(f.normal.y) > .5 else Vector((x - c.x, 0, z - c.z))
            if f.normal.dot(out) < 0: f.normal_flip()
        m.d(bm, tint, m=M); return
    for i in range(n):
        a0, a1 = pi * i / n + .012, pi * (i + 1) / n - .012; key = i == n // 2; o = w + t * (1.35 if key else r.uniform(.9, 1.06)); yy = Y + (.05 * sc if key else r.uniform(-.02, .02) * sc); ri = w - (.05 * sc if key else 0)
        if not vous and r.random() < .16 and not key: yy = T / 2 - .12 * sc
        c = [P(a0, ri, -yy), P(a1, ri, -yy), P(a1, o, -yy), P(a0, o, -yy)]; b = [(p[0], -p[1], p[2]) for p in c]; q = [c, b[::-1]] + [[c[k], c[(k + 1) % 4], b[(k + 1) % 4], b[k]] for k in range(1 if FAR else 4)]; cc = Vector(P((a0 + a1) / 2, (ri + o) / 2, 0)); bm = facing(quads(q, lambda v: (v.x + v.y * .6 + i * .7, v.z + v.y * .4)), lambda v: v - cc)
        if vous and not FAR: bmesh.ops.bevel(bm, geom=bm.edges[:], offset=.03 * sc, segments=1, profile=.6, affect='EDGES', clamp_overlap=True)
        m.d(bm, PALE if key else tint, m=M, jit=.12)
    if s > -2: b = hewn(w * 2 + .5 * sc, T + .24 * sc, .26 * sc, r, .04 * sc, .015); bmesh.ops.translate(b, vec=(x, 0, s - .1 * sc), verts=b.verts); m.d(b, PALE, m=M)
MOULD = [(0, -.5), (.24, -.5), (.27, -.36), (.4, -.3), (.46, -.12), (.62, -.05), (.62, .08), (.8, .14), (.95, .3), (1, .36), (1, .5), (0, .5)]
def cornice(m, M, x0, x1, z, h, y, out, sc=1.25, r=random, tint=PALE, gone=.0, prof=MOULD):
    """Moulded course on both faces of a wall: stones of 1 to 2 m, some lost. y = half the wall, out = how far it stands out."""
    x = x0; prof = [(0, -.5), (.45, -.2), (.98, .1), (1, .5), (0, .5)] if FAR else prof; runs = {}
    while x < x1 - .05:
        L = min(r.uniform(1.1, 1.9) * sc, x1 - x)
        if x1 - x - L < .5: L = x1 - x
        for g in (-1, 1):
            if r.random() < gone: continue
            q = r.uniform(-.02, .02) * sc
            if FAR: runs.setdefault(g, []); W = runs[g]; W[-1].__setitem__(1, x + L) if W and abs(W[-1][1] - x) < .05 else W.append([x, x + L]); continue
            e = [(g * (y - .1 + (out + .1) * p + q * (p > 0)), z + h * k) for p, k in prof]; a, b = x + .012, x + L - .012; o = [[(a, *p) for p in e], [(b, *p) for p in e]]
            bm = _strip(o, True, lambda i, j: (i * .16, j * L), True, True); bmesh.ops.recalc_face_normals(bm, faces=bm.faces); m.d(bm, tint, m=M, jit=.1)
        x += L
    for g, W in runs.items():
        for a, b in W: o = [[(u, g * (y - .1 + (out + .1) * p), z + h * k) for p, k in prof] for u in (a, b)]; bm = _strip(o, True, lambda i, j: (i * .16, j * (b - a)), True, True); bmesh.ops.recalc_face_normals(bm, faces=bm.faces); bmesh.ops.delete(bm, geom=[f for f in bm.faces if f.calc_center_median().y * g < y - .05], context='FACES_ONLY'); m.d(bm, tint, m=M)
def rubble(m, r, n, place, s=(.8, 1.8), tint=STONE):
    """Fallen stones, half sunk in the ground, a few with a carved face."""
    for i in range(n):
        a, b, c = r.uniform(*s), r.uniform(*s), r.uniform(.7, 1.2) * (s[0] + s[1]) / 2.6; x, y, z = place(i); bm = bare(hewn(a, b, c, r, .09, .07), (0, 0, -1)); m.d(bm, tint, m=T(x, y, z) @ Rot(r.uniform(-.4, .4), r.uniform(-.4, .4), r.random() * 6.3))
def broken(L, H, amount, seed, step=.75):
    """Skyline of a wall that has been falling for centuries: bites, never a smooth slope."""
    o = random.Random(seed).random() * 50
    def top(x): t = x / L * 3 + 1.5; k = max(0, fbm((t + o, o * .7, 1), 1, 3) * 1.5 + .3) + .1 * n3((x * .9, o, 2), 1); return math.floor(max(H * .22, H * (1 - amount * max(0, k))) / step + .5) * step
    return top
def keep(name, seed, w, H, old):
    m = Ruin(name); r = random.Random(seed * 77); sc = 1.25; T_ = 1.1; C = C0 * sc; fh = round(H / 4 / C) * C; hs = [H * (1 if i == 0 else .62 if i == 1 else .8 if i == 2 else 1) for i in range(4)]; tops = [broken(w, round(hs[i] / C) * C, .35 if i == 0 else .75, seed * 13 + i, C) for i in range(4)]; e = w / 2
    for i in range(4):  # the old build turned each wall by a quarter; its faces keep their planes
        a = i * pi / 2; M = T(math.sin(a) * (e - T_ / 2), -math.cos(a) * (e - T_ / 2), 0) @ Rot(z=a); bw = w / 2; hw = round(bw * .27, 2); holes = []; g = tops[i]
        for f in range(4):
            for b in (-1, 1):
                cx = b * bw / 2; sill = f * fh + (C if f else -3.5); spring = f * fh + math.floor(fh * .6 / C) * C
                if min(g(cx + q * (hw + .9)) for q in (-1, -.5, 0, .5, 1)) > spring + hw + 1.0: holes.append((cx, hw, sill, spring))
        nb = [tops[(i + 3) % 4](e - .3), tops[(i + 1) % 4](-e + .3)]; masonry(m, M, w, T_, g, holes, sc, seed * 5 + i, ends=(nb[0], nb[1]), miss=.05, vous=False)
        z = round(H * .25 / C) * C
        for zz, gone in ((z, .12), (z + 2 * fh, .4)):
            x = -e
            while x < e - .3:
                x1 = min(e, x + w / 4)
                if min(g(x + .1), g(x1 - .1)) > zz + .5: cornice(m, M @ T(0, 0, 0), x - (.25 if x <= -e else 0), x1 + (.25 if x1 >= e else 0), zz, .5, T_ / 2, .28, sc, r, gone=gone)
                x = x1
        for k in range(int(min(g(-e + .4), nb[0]) / (C * 2))):  # corner stones, long and short in turn
            for q, (lx, ly) in enumerate(((1.35, .75),) if k % 2 else ((.75, 1.35),)): b = bare(hewn(lx, ly, C * 2 - .04, r, .05, .02), (1, 0, 0), (0, 1, 0), (0, 0, 1), (0, 0, -1)); m.d(b, PALE, m=M @ T(-e + lx / 2 - .06, -T_ / 2 + ly / 2 - .06, (k * 2 + 1) * C), jit=.12)
    rubble(m, r, 9, lambda i: (r.uniform(-.85, .85) * w, r.uniform(-.85, .85) * w, r.uniform(-.1, .25))); return m.done(old)
def wall(name, seed, L, old):
    m = Ruin(name); r = random.Random(seed * 91); sc = 1.25; C = C0 * sc; T_ = 1.2; H = round((11.5, 12.1, 13.9)[seed - 1] / C) * C; g = broken(L, H, .75, seed * 17 + 2, C); bw = L / 5; fh = H / 2; hw = 1.55; holes = []
    for f in range(2):
        for b in range(5):
            cx = -L / 2 + (b + .5) * bw; sill = round((fh + 1.2) / C) * C if f else -3.5; spring = math.floor((f * fh + fh * .6) / C) * C; ww = hw if not f else 1.1
            if min(g(cx + q * (ww + .9)) for q in (-1, -.5, 0, .5, 1)) > spring + ww + .9: holes.append((cx, ww, sill, spring))
    masonry(m, Matrix(), L, T_, g, holes, sc, seed * 7, miss=.045)
    for i in range(5):  # buttresses: stacked stones, narrower above a sloped shoulder
        x = -L / 2 + (i + .02) * bw + .3; h = min(g(max(-L / 2 + .2, x)) - C, r.uniform(5.5, 9)); z = 0; k = 0; m.d(bare(box(1.0, 1.9, 4, 0), (0, 0, 1), (0, 0, -1)), STONE, m=T(x, 0, -2.02))
        while z < h: q = C * r.choice((1, 1.5, 2)); up = z > h * .55; b = hewn((.95, .8)[up] + r.uniform(-.05, .05), (1.9, 1.62)[up] + r.uniform(-.05, .05), q - .03, r, .05, .02); bare(b, (0, 0, 1), (0, 0, -1)); m.d(b, STONE, m=T(x, 0, z + q / 2), jit=.14); z += q; k += 1
        b = bmesh.new(); o = [(-.95, 0), (.95, 0), (.7, .3), (0, .52), (-.7, .3)]; m.d(prism(o, 1.0, .03, 1), PALE, m=T(x, 0, z - .02))
    z = round(6.1 / C) * C; x = -L * .45
    while x < L * .3:
        if min(g(x), g(x + 1.4)) > z + .5: cornice(m, Matrix(), x, x + 1.45, z, .42, T_ / 2, .26, sc, r, gone=.15)
        x += 1.45
    rubble(m, r, 12, lambda i: (r.uniform(-.5, .5) * L, -r.uniform(1.4, 4.2), r.uniform(-.1, .3))); return m.done(old)
def aqueduct(name, gone, old):
    m = Ruin(name); r = random.Random(5 if gone else 6); sc = 1.5; C = C0 * sc; T_ = 2.6; st = [(5.3, 9.6), (4.2, 11.4), (1.6, 13.2), (-1.2, 14.4), (-3.5, 16.8), (-9, 21.6)]
    top = (lambda x: round(next(h for q, h in st if x >= q) / C) * C + (C if n3((x * 2, 3, 1), 1) > .25 else 0) * (x > -3.4)) if gone else (lambda x: 21.6)
    holes = [(0, 4.6, -5.5, 6.0)] + ([] if gone else [(c, 1.45, 14.4, 17.4) for c in (-4.33, 0, 4.33)]); masonry(m, Matrix(), 13, T_, top, holes, sc, 11 if gone else 12, z0=-6, miss=.035, flat=not gone)
    for x in (-5.6, 5.6): cornice(m, Matrix(), x - .95 - .3 * (x < 0), x + .95 + .3 * (x > 0), 5.7, .6, T_ / 2, .5, sc, r)
    if not gone:
        cornice(m, Matrix(), -6.55, 6.55, 12.9, .62, T_ / 2, .5, sc, r, gone=.06); cornice(m, Matrix(), -6.55, 6.55, 21.75, .72, T_ / 2, .6, sc, r, gone=.05)
        m.d(quads([[(-6.5, -1.85, 22.1), (6.5, -1.85, 22.1), (6.5, -.65, 22.1), (-6.5, -.65, 22.1)], [(-6.5, .65, 22.1), (6.5, .65, 22.1), (6.5, 1.85, 22.1), (-6.5, 1.85, 22.1)], [(-6.5, -.65, 21.62), (6.5, -.65, 21.62), (6.5, .65, 21.62), (-6.5, .65, 21.62)], [(-6.5, -.65, 21.62), (6.5, -.65, 21.62), (6.5, -.65, 22.1), (-6.5, -.65, 22.1)][::-1], [(-6.5, .65, 21.62), (6.5, .65, 21.62), (6.5, .65, 22.1), (-6.5, .65, 22.1)]], lambda c: (c.x, c.y + c.z)), STONE)  # the water channel on top
        for x in (-5.2, -2.6, 0, 2.6, 5.2): [m.d(bare(box(.5, .42, .4, 0), (0, -g, 0), (0, 0, 1)), PALE, m=T(x, g * (T_ / 2 + .21), 12.4)) if FAR else m.d(prism([(0, 0), (g * .42, .25), (g * .42, .55), (0, .55)], .5, .02, 1), PALE, m=T(x, g * T_ / 2, 12.05)) for g in (-1, 1)]  # corbels under the course
    rubble(m, r, 12 if gone else 3, lambda i: ((r.random() - .3) * 9, (r.random() - .5) * 9, r.uniform(-.3, .3)), (1, 2)); return m.done(old)
def shaft(m, M, h, cut=False, seed=1, flutes=16, drums=4, ornate=True, tint=PALE):
    """Fluted column on a moulded base; whole ones carry a leaf capital. Drums are slightly out of line, flutes chipped."""
    r = random.Random(seed); K = flutes * 3; R = lambda z: .86 - .14 * (max(0, z) / max(h, 9)) ** 1.6
    b = hewn(2.3, 2.3, .5, r, .06, .02); m.d(b, tint, m=M @ T(0, 0, .1)); m.d(lathe([(1.08, .33), (1.08, .5), (.92, .62), (.96, .82), (.88, .87)], 8) if FAR else lathe(smooth_profile([(1.02, .33), (1.1, .4), (1.1, .5), (1.0, .57), (.93, .6), (.92, .68), (.99, .72), (1.0, .79), (.93, .85), (.88, .87)], 1), 24), tint, m=M)
    z = .85; k = 0; top = h if not cut else h + .1
    while z < top - .1:
        z1 = min(top, z + (top - .85) / drums); last = z1 >= top - .1; off = Vector((r.uniform(-.018, .018), r.uniform(-.018, .018), 0)); tw = r.uniform(-.03, .03); n = 1 if FAR else 4; rows = []
        for i in range(n + 1):
            t = i / n; zz = z + .012 + (z1 - z - .024) * t; q = []
            for a in range(K):
                an = 2 * pi * a / K + tw; f = a % 3; e = R(zz) * (1 if f == 0 else .9); chip = max(0, n3((math.cos(an) * 2, math.sin(an) * 2, zz * 1.3), 1, seed) - .3) * .26; e -= chip * (1 if f == 0 else .45) + (.03 if t in (0, 1) else 0); y = zz
                if cut and last: y = z + (zz - z) * (1 + .55 * (n3((math.cos(an) * .9, math.sin(an) * .9, 4), 1, seed) + .12 * n3((math.cos(an) * 4, math.sin(an) * 4, 1), 1)))
                q.append(off + Vector((e * math.cos(an), e * math.sin(an), y)))
            rows.append(q)
        if cut and last:
            c = sum((p for p in rows[-1]), Vector()) / K
            e = rows[-1]; f_ = [e] + [[c + (p - c) * u + Vector((0, 0, .2 * n3((p.x * 4 * u, p.y * 4 * u, 7), 1, seed) - .1 * (1 - u))) for p in e] for u in (.72, .4, .12)]; Q = [[f_[j][i], f_[j][(i + 1) % K], f_[j + 1][(i + 1) % K], f_[j + 1][i]] for j in range(3) for i in range(K)] + [[f_[3][i], f_[3][(i + 1) % K], c - Vector((0, 0, .1))] for i in range(K)]
            m.d(facing(quads([[tuple(v) for v in q] for q in Q], lambda v: (v.x, v.y)), UP), tint, m=M, wear=.3)
        m.d(_strip(rows, True, lambda i, j: (i / K * 5.2, rows[j][0].z)), tint, m=M, jit=.09); z = z1; k += 1
    if cut: return
    a = .72
    if FAR: m.d(lathe([(a, h - .02), (a + .22, h + .1), (a + .3, h + .35), (a + .42, h + .64)] if ornate else [(a, h - .02), (a + .08, h + .5), (a + .3, h + .64)], 8), tint, m=M); m.d(box(2.3, 2.3, .38, 0), tint, m=M @ T(0, 0, h + .81)); return
    m.d(lathe(smooth_profile([(a, h - .02), (a + .1, h + .02), (a + .1, h + .09), (a + .01, h + .13), (a + .01, h + .4), (a + .07, h + .54), (a + .3, h + .64)], 1), 20), tint, m=M)
    if ornate:
        for row, (n, z, l, w, o) in enumerate(((8, h - .1, .44, .58, 0), (8, h + .06, .56, .5, .5))):  # two rows of leaves that curl outwards
            for i in range(n):
                q = Rot(z=2 * pi * (i + o) / n); g = [[(u * w / 2 * (1, .95, .6, .2)[j], -(a + .1 + ((-.09, .08, .27, .4), (-.05, .05, .2, .34))[row][j] - abs(u) * .1), z + l * (0, .55, .95, .74)[j]) for u in (-1, 0, 1)] for j in range(4)]; lf = sheet(g, lambda i, j: (i * .3, j * .2), lambda c: (0, -1, .2)); m.d(lf, tint, m=M @ q, jit=.1)
        for i in range(4): q = Rot(z=pi / 4 + i * pi / 2); m.d(cyl(.17, .24, 12, .03), tint, m=M @ q @ T(0, -1.2, h + .5) @ Rot(y=pi / 2) @ T(0, 0, -.12)); m.d(tube([(0, -.78, h + .3), (0, -.95, h + .5), (0, -1.12, h + .64)], .09, 6), tint, m=M @ q)
    ab = []
    for z in (h + .62, h + .7, h + .74, h + 1.0): e = 1.25 if z > h + .72 else 1.16; ab.append([(e * x - .16 * e * (1 - abs(q) ** 2) * abs(nx) * (1 if x > 0 else -1), e * y - .16 * e * (1 - abs(q) ** 2) * abs(ny) * (1 if y > 0 else -1), z) for nx, ny, dx, dy in ((0, -1, 1, 0), (1, 0, 0, 1), (0, 1, -1, 0), (-1, 0, 0, -1)) for q in (-1, -.5, 0, .5) for x, y in [(nx + dx * q, ny + dy * q)]])
    bm = _strip(ab, True, lambda i, j: (i * .5, j * .2), True, True); bmesh.ops.recalc_face_normals(bm, faces=bm.faces); m.d(bm, tint, m=M)
def column(name, h, old): m = Ruin(name); shaft(m, Matrix(), h, h < 9, 3 if h < 9 else 5, drums=2 if h < 9 else 4); return m.done(old)
def rotunda(old):
    m = Ruin('dome'); R0 = 9; r = random.Random(9)
    for i in range(12):
        if i in (4, 5): continue
        a = i / 12 * 6.283; shaft(m, T(math.cos(a) * R0, -math.sin(a) * R0, 0) @ Rot(z=-a), 9, False, 20 + i, 10, 2, False)
    # ring of moulded beams over the columns, open where two of them fell
    A0, A1 = 2.9 + .02, 2.9 - 5.1; n = 40; prof = [(8.2, 10.02), (9.75, 10.02), (9.75, 10.32), (9.85, 10.36), (9.85, 10.66), (9.92, 10.72), (9.92, 10.95), (10.12, 11.05), (10.2, 11.25), (10.2, 11.38), (8.2, 11.38)]
    for i in range(20):
        a, b = A0 + (A1 - A0) * i / 20, A0 + (A1 - A0) * (i + 1) / 20 + .004; o = r.uniform(-.03, .03); rows = [[((q + o) * math.cos(t), (q + o) * math.sin(t), z) for q, z in prof] for t in (a, (a + b) / 2, b)]; bm = _strip(rows, True, lambda i, j: (i * .3, j * 1.1), True, True); bmesh.ops.recalc_face_normals(bm, faces=bm.faces); m.d(bm, PALE, jit=.1)
    # dome: stone rings outside with steps at the foot, sunk panels inside, an eye at the top and a great bite where the roof came down
    U, V_ = 48, 15; RO, RI = 9.35, 8.7; el = lambda j: .06 + (1.36 - .06) * j / V_
    keep_ = lambda i, j: fbm((math.cos(2 * pi * i / U) * 1.4, math.sin(2 * pi * i / U) * 1.4, j * .16), 1, 3, 3) * .9 + math.cos(2 * pi * i / U - .5) * .2 + j * .004 < .27 or j == 0 and (i * 7) % 5 > 1
    on = [[keep_(i, j) for i in range(U)] for j in range(V_)]; at = lambda i, e, q: Vector((q * math.cos(e) * math.cos(2 * pi * i / U), q * math.cos(e) * math.sin(2 * pi * i / U), 10.9 + q * math.sin(e) * .9)); Q, I, E = [], [], []
    for j in range(V_):
        for i in range(U):
            if not on[j][i]: continue
            e0, e1 = el(j), el(j + 1); q = RO + (.42 - .13 * j if j < 3 else 0); Q.append(([at(i, e0, q), at(i + 1, e0, q), at(i + 1, e1, q), at(i, e1, q)], i, j))
            if j < 3: E.append([at(i, e1, q), at(i + 1, e1, q), at(i + 1, e1, q - .13), at(i, e1, q - .13)])
            p = [at(i, e0, RI), at(i + 1, e0, RI), at(i + 1, e1, RI), at(i, e1, RI)]; c = sum(p, Vector()) / 4; f = [c + (v - c) * .68 for v in p]; s = [c * 1 + (v - c) * .6 + (c - Vector((0, 0, 10.9))).normalized() * .22 for v in p]
            if FAR:
                I.append(p)
                if j < 12: E.append([v + (Vector((0, 0, 10.9)) - c).normalized() * .03 for v in f][::-1])
            else: I += [[p[k], p[(k + 1) % 4], f[(k + 1) % 4], f[k]] for k in range(4)] + [[f[k], f[(k + 1) % 4], s[(k + 1) % 4], s[k]] for k in range(4)] + [s] if j < 12 else [p]
            for di, dj, k0, k1 in ((-1, 0, (i, e0), (i, e1)), (1, 0, (i + 1, e0), (i + 1, e1)), (0, 1, (i, e1), (i + 1, e1)), (0, -1, (i, e0), (i + 1, e0))):
                jj = j + dj
                if jj < 0 or (jj < V_ and on[jj][(i + di) % U]): continue
                E.append([at(k0[0], k0[1], q), at(k1[0], k1[1], q), at(k1[0], k1[1], RI), at(k0[0], k0[1], RI)])
                if r.random() < .8 and not FAR: mid = (at(k0[0], k0[1], (q + RI) / 2) + at(k1[0], k1[1], (q + RI) / 2)) / 2; b = hewn((at(*k0, q) - at(*k1, q)).length * r.uniform(.7, 1), q - RI + r.uniform(-.05, .1), r.uniform(.35, .7), r, .07, .06); up = (mid - Vector((0, 0, 10.9))).normalized(); X = (at(*k1, q) - at(*k0, q)).normalized(); Zv = X.cross(up); m.d(b, STONE, m=Matrix((( X.x, up.x, Zv.x, mid.x), (X.y, up.y, Zv.y, mid.y), (X.z, up.z, Zv.z, mid.z), (0, 0, 0, 1))))
    bm = bmesh.new(); Lu = bm.loops.layers.uv.new('uv'); vm = {}
    for p, i, j in Q:
        f = bm.faces.new([vm.setdefault(tuple(round(c, 3) for c in v), None) or vm.__setitem__(tuple(round(c, 3) for c in v), bm.verts.new(v)) or vm[tuple(round(c, 3) for c in v)] for v in p]); sx = max(1, round(3 * math.cos(el(j)))) / 2 * .8
        for l, (di, dj) in zip(f.loops, ((0, 0), (1, 0), (1, 1), (0, 1))): l[Lu].uv = ((i + di) * sx, (j + dj) * C0)
    m.a(facing(bm, lambda c: c - Vector((0, 0, 10.9))), STONE); m.d(facing(quads(I, lambda c: (math.atan2(c.y, c.x) * 5, c.z)), lambda c: Vector((0, 0, 10.9)) - c), PALE); ed = quads(E, lambda c: (c.x + c.y, c.z)); bmesh.ops.recalc_face_normals(ed, faces=ed.faces); m.d(ed, DARK)
    rubble(m, r, 7, lambda i: (lambda a, q: (math.cos(a) * q, math.sin(a) * q, r.uniform(0, .3)))(r.uniform(-2.7, -1.6), r.uniform(4, 9)), (.8, 1.9)); return m.done(old)
MAKE = {'keep0': lambda: keep('keep0', 1, 9.28, 22.68, (-6.92, -5.2, -4.1, 5.97, 6.76, 22.9)), 'keep1': lambda: keep('keep1', 2, 9.57, 36.83, (-5.78, -7.82, -4.1, 8.17, 8.55, 35.5)), 'keep2': lambda: keep('keep2', 3, 10.88, 24.9, (-9.62, -9.76, -4.1, 9.58, 10.05, 25.3)),
    'wall0': lambda: wall('wall0', 1, 27.32, (-14, -4.95, -4.1, 14.24, .85, 11.5)), 'wall1': lambda: wall('wall1', 2, 29.72, (-15.19, -4.98, -4.1, 15.04, .85, 12.1)), 'wall2': lambda: wall('wall2', 3, 26.93, (-13.81, -5.03, -4.1, 13.74, .85, 13.9)),
    'aque0': lambda: aqueduct('aque0', False, (-6.9, -5.1, -6.12, 6.9, 4.85, 22.15)), 'aque1': lambda: aqueduct('aque1', True, (-6.9, -5.16, -6.12, 6.9, 5.41, 21.72)), 'col0': lambda: column('col0', 10, (-1.25, -1.25, -.15, 1.25, 1.25, 11)), 'col1': lambda: column('col1', 5, (-1.15, -1.15, -.15, 1.15, 1.15, 5.58)), 'dome': lambda: rotunda((-10.25, -10.25, -.15, 10.25, 10.25, 19.5))}
if __name__ == '__main__':
    want = sys.argv[sys.argv.index('--') + 1].split(',') if '--' in sys.argv else list(MAKE); p = Pack('ruins.bin' if len(want) == len(MAKE) else 'try_ruins.bin')
    for n in want:
        p.add(MAKE[n](), lods=(1,), sharp=.6, ao=2.2); FAR = True; f = MAKE[n](); FAR = False
        f.name = n + '_far'; p.add(f, lods=(1,), sharp=.45, ao=2.2)
    p.save()
