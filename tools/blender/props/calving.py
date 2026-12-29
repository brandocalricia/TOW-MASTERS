# The Calving (Glacier Fjord): the front of a glacier, the block that breaks off it in pieces that fit together, and crumbs.
# x = sideways from the boat's line, y = metres past the middle of the zone, z = up from the water. Nothing below 14 m may enter |x| < 14.6.
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from ice import *
Y0, HALF = 12.0, 13.0
def base(y): return 33 + 14 * (y / 95) ** 2 + 46 * sm(.76, 1, abs(y) / 95) ** 1.5 + 5 * fbm((y * .035, 4, 0), 1, 3, 1)
def big(y, z): w = .8 * n3((y * .1, z * .06, 3), 1); return cells(y / 8.5 + w, z / 24 + .5 * w + .13 * math.floor(y / 8.5), 1)
def top(y):
    b = big(y, 34); g = cells(y / 3.4, 7.3, 4); return 34 + 7 * fbm((y * .03, 0, 0), 1, 3, 2) - 9 * (abs(y) / 95) ** 3 + 7 * (h2(b[1], b[2], 3) - .5) * sm(0, .2, b[0]) + 3.4 * (h2(g[1], 1, 8) - .5) * sm(0, .12, g[0]) - 5 * (1 - sm(0, .22, b[0]))
def facets(y, z, s=1):
    if s == 1: b = big(y, z); x = (4.2 * (h2(b[1], b[2], 12) - .5) + (h2(b[1], b[2], 13) - .5) * .5 * b[3] * 8.5 + (h2(b[1], b[2], 14) - .5) * .16 * b[4] * 24) * sm(0, .2, b[0])
    else: x = 4.2 * scallop(y / 11, z / 13, s, .5, .8)
    w = .5 * n3((y * .3, z * .2, s), 1); return x + 1.9 * scallop(y / 4.4 + w, z / 6.8 + w, s + 1, .7, .9) + .75 * scallop(y / 1.9 + w * 2, z / 2.7, s + 2, .6, .8) + .16 * fbm((y, z, s), 1.1, 4, s)
def crack(y, z): b = big(y, z); side = .3 + .7 * sm(.5, .95, abs(b[3]) / (abs(b[3]) + abs(b[4]) * .6 + 1e-6)); return (1 - sm(0, .17, b[0])) * side
def front(y, z):
    x = facets(y, z); g = 1.5 * math.exp(-((z - .5) / 1.0) ** 2); k = sm(0, 5, z); return base(y) + 3 * min(1, max(0, (z + 5) / 41)) + x * (.35 + .65 * k) + 3.4 * crack(y, z) * k + g + 6 * sm(.94, 1, abs(y) / 95)
def hollow(y, z):
    """How deep the block reaches into the wall."""
    a = abs(y - Y0 - 1.6 * n3((z * .13, 2, 0), 1) - .8 * n3((z * .6, 7, 0), 1)) / HALF; return 8.6 * max(0, 1 - a ** 5) ** .5 * sm(.2, 3.4, z + 1.3 * n3((y * .35, 0, 4), 1)) if a < 1 else 0
def scar(y, z):
    d = hollow(y, z); q = facets(y, z, 21); k = sm(.3, 3, d); return front(y, z) + d + k * (q * .55 - facets(y, z) * .8 - 3 * crack(y, z))
P = Pack('show_glacier.bin'); R.seed(5)
def wall():
    m = Model('face'); NV, NF, NT = 330, 72, 24; rows = []
    for j in range(NV + 1):
        s = 2 * j / NV - 1; y = 95 * (s * .72 + .28 * s ** 3) + 0; H = top(y); row = []; sy = 1 - sm(.93, 1, abs(y) / 95)
        for i in range(NF + 1): t = i / NF; z = -5 + (H + 5) * (t * .8 + .2 * t * t); row.append((scar(y, z), y, -6 + (z + 6) * sy))
        x1 = row[-1][0]
        for i in range(1, NT + 1):
            q = i / NT; x = x1 + 62 * q ** 1.7; c = cells(x / 5.5 + .5 * n3((x * .1, y * .1, 2), 1), y / 6.5, 31); e = (1 - sm(0, .2, c[0])); z = H * (1 - q * .0) + 15 * q + ((h2(c[1], c[2], 9) - .5) * 6 + c[3] * 3 - 5 * e + 1.2 * fbm((x, y, 0), .5, 3, 7)) * sm(0, .12, q) * (1 - q * .4); z = (z + 6) * (1 - sm(.85, 1, q)) - 6; row.append((x, y, -6 + (z + 6) * sy))
        rows.append(row)
    bm = bmesh.new(); g = [[bm.verts.new(p) for p in r] for r in rows]
    for j in range(NV):
        for i in range(NF + NT): bm.faces.new((g[j][i], g[j + 1][i], g[j + 1][i + 1], g[j][i + 1]))
    if bm.faces: bm.normal_update()
    if sum(f.normal.x for f in bm.faces) > 0: bmesh.ops.reverse_faces(bm, faces=bm.faces)
    m.add(bm, 'snow', PALE, jit=0)
    def look(v):
        y, z = v.co.y, v.co.z; d = hollow(y, z) if z < top(y) + 1 else 0; on = v.co.x < base(y) + 22; return (max(sm(.25, 2.2, d), .3 * (h2(*big(y, z)[1:3], 17) > .72) * on), crack(y, z) * .9 if on and d < .3 else 0)
    paint_ice(m, look, .55, 2.5); return m
def block():
    """The missing piece as one closed body."""
    NY, NZ = 38, 48; bm = bmesh.new(); F, B = [], []
    for j in range(NY + 1):
        y = Y0 - HALF * 1.12 + 2 * HALF * 1.12 * j / NY; H = top(y); f, b = [], []
        for i in range(NZ + 1): z = -1 + (H + 1) * i / NZ; x0, x1 = front(y, z), scar(y, z); f.append(bm.verts.new((x0 - .02, y, z))); b.append(bm.verts.new((max(x1, x0 + .03) - .02, y, z)))
        F.append(f); B.append(b)
    for j in range(NY):
        for i in range(NZ): bm.faces.new((F[j][i], F[j][i + 1], F[j + 1][i + 1], F[j + 1][i])); bm.faces.new((B[j][i], B[j + 1][i], B[j + 1][i + 1], B[j][i + 1]))
        bm.faces.new((F[j][NZ], B[j][NZ], B[j + 1][NZ], F[j + 1][NZ])); bm.faces.new((F[j][0], F[j + 1][0], B[j + 1][0], B[j][0]))
    for i in range(NZ): bm.faces.new((F[0][i], B[0][i], B[0][i + 1], F[0][i + 1])); bm.faces.new((F[NY][i], F[NY][i + 1], B[NY][i + 1], B[NY][i]))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces); return bm
def tear(p, s=.36):
    """Same shift for the same place, so broken faces still fit each other."""
    c = noise.voronoi(Vector(p) * .55)[1][0]; k = noise.cell_vector(c * 7.1) - Vector((.5, .5, .5)); d = Vector(p) - c / .55; return Vector((fbm(p, .4, 4, 1), fbm(p, .4, 4, 11), fbm(p, .4, 4, 21))) * s + k * d.dot(k) * .3
def pieces():
    whole = block(); r = random.Random(12); S = []
    for i, (n, z0, z1) in enumerate(((3, 3, 9), (4, 9, 17), (3, 17, 25), (4, 25, 31), (4, 31, 40))):
        for k in range(n): S.append(Vector((base(Y0) + 5 + r.uniform(-1.6, 1.6), Y0 + HALF * (2 * (k + .5) / n - 1) * .84 + r.uniform(-1.4, 1.4), r.uniform(z0 + .8, z1 - .8))))
    out = []
    for i, s in enumerate(S):
        bm = whole.copy(); keep = bm.faces.layers.int.new('cut')
        for j, o in enumerate(S):
            if i == j or not bm.faces: continue
            d = o - s; bmesh.ops.bisect_plane(bm, geom=bm.verts[:] + bm.edges[:] + bm.faces[:], dist=1e-4, plane_co=(s + o) / 2, plane_no=d.normalized(), clear_outer=True)
            ed = [e for e in bm.edges if e.is_boundary]
            if ed:
                for f in bmesh.ops.holes_fill(bm, edges=ed, sides=0)['faces']: f[keep] = 1
        if len(bm.faces) < 12: bm.free(); continue
        bmesh.ops.triangulate(bm, faces=bm.faces, ngon_method='EAR_CLIP')
        for _ in range(7):
            ed = [e for e in bm.edges if e.calc_length() > 1.05]
            if not ed: break
            bmesh.ops.subdivide_edges(bm, edges=ed, cuts=1); bmesh.ops.triangulate(bm, faces=[f for f in bm.faces if len(f.verts) > 3], quad_method='SHORT_EDGE', ngon_method='BEAUTY')
        bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=.03); cut = {tuple(round(c, 3) for c in v.co): sum(f[keep] for f in v.link_faces) / max(1, len(v.link_faces)) for v in bm.verts}
        m = Model(f'c{len(out):02d}'); fr = []
        for v in bm.verts:
            c = v.co.copy(); q = cut.get(tuple(round(a, 3) for a in c), 0); back = c.x > (front(c.y, c.z) + scar(c.y, c.z)) / 2 and hollow(c.y, c.z) > 1; fr.append(1.0 if back else q); v.co = c + tear(c) * (.35 + .65 * fr[-1])
        m.add(bm, 'snow', PALE, jit=0); bmvs = list(m.bm.verts)
        idx = {v: k for k, v in enumerate(bmvs)}; paint_ice(m, lambda v: (fr[idx[v]], 0), .6, 26); out.append(m)
    whole.free(); return out
m = wall(); bad = sum(1 for v in m.bm.verts if abs(v.co.x) < 14.6 and .2 < v.co.z < 13.5); print('CLEAR' if not bad else f'BLOCKED {bad}', flush=True); P.add(m, (1,), tri=True, ao=7, sharp=.6)
for m in pieces(): P.add(m, (1,), tri=True, ao=2.5, sharp=.55)
for i in range(5):  # broken bits, about a metre across
    m = Model(f'b{i}'); m.add(rock(i * 5 + 2, .62, .5, .42, 2, 9, .62, .1, 1.6), 'snow', PALE, jit=0); paint_ice(m, lambda v: (.25 + .6 * (n3(v.co, 1.3, i) > 0), 0), .7, 9); P.add(m, (1,), tri=True, ao=.6, sharp=.5)
P.save()
