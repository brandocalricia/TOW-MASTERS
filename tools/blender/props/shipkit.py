# Helpers for ships and big machines: parts that read from the shared picture (machine_sheet.py), hulls, decks, houses, railings, stairs, lettering.
# Author space as in lib.py: x right, y forward, z up, metres.
from lib import *
from lib import _strip, _bevel  # not part of the star import
P2 = 2048
def box(sx, sy, sz, b=.012, seg=1):
    bm = bmesh.new(); bmesh.ops.create_cube(bm, size=1); bmesh.ops.scale(bm, vec=(sx, sy, sz), verts=bm.verts); return _bevel(bm, min(b, min(sx, sy, sz) * .45), seg)
def cyl(r, h, seg=24, b=.01, r1=None, bseg=1, z0=0):
    bm = bmesh.new(); bmesh.ops.create_cone(bm, cap_ends=True, segments=seg, radius1=r, radius2=r if r1 is None else r1, depth=h); bmesh.ops.translate(bm, vec=(0, 0, h / 2 + z0), verts=bm.verts)
    if b: bmesh.ops.bevel(bm, geom=[e for e in bm.edges if len(e.link_faces) == 2 and abs(e.verts[0].co.z - e.verts[1].co.z) < 1e-5], offset=min(b, h * .4), segments=bseg, profile=.6, affect='EDGES', clamp_overlap=True)
    return bm
CELLS = {'hull': (0, 448, 0, 2048), 'wreckhull': (448, 832, 0, 2048), 'wall': (832, 1088, 0, 2048), 'box': (1088, 1344, 0, 1024), 'boxend': (1088, 1344, 1024, 1280), 'roof': (1088, 1344, 1280, 2048), 'deck': (1600, 2048, 0, 2048),
    **{n: (1344, 1600, i * 256, i * 256 + 256) for i, n in enumerate(('louvre', 'door', 'fan', 'hatch', 'tread', 'tyre', 'grille', 'bolts'))}}
SIZE = {'hull': (118, 14), 'wreckhull': (92, 12), 'wall': (32, 4), 'box': (12.2, 2.6), 'boxend': (2.44, 2.6), 'roof': (12, 4), 'deck': (64, 14)}
def suv(cell, u, v):
    """Place in the picture: u to the right and v up, 0..1 of a cell. Strips over the full width may run on past 1."""
    r0, r1, c0, c1 = CELLS[cell]; e = 1.5; v = min(max(v, 0), 1); full = c1 - c0 == P2
    x = u * P2 if full else c0 + e + min(max(u, 0), 1) * (c1 - c0 - 2 * e); y = r1 - e - v * (r1 - r0 - 2 * e); return (x / 32, (1 - y / P2) * 64)
def facing(bm, out):
    """Turns every face so that it looks along out(centre)."""
    bm.normal_update()
    for f in bm.faces:
        if f.normal.dot(Vector(out(f.calc_center_median()))) < 0: f.normal_flip()
    return bm
UP = lambda c: (0, 0, 1)
class Machine(Model):
    def __init__(s, name):
        super().__init__(name); a = [s.bm.verts.new((i * .001, 0, .3 + j * .001)) for i, j in ((0, 0), (1, 0), (0, 1))]  # pins the picture's zero corner, see Pack.add
        for v in a: v[s.col] = (.1, .1, .1, 1); v[s.mat] = (0, 0, 0, .48)
        for l in s.bm.faces.new(a).loops: l[s.uv].uv = (0, 0)
    def t(s, bm, layer='plain', tint=(.5, .5, .5), rough=1.0, wear=1.0, own=False, glow=0.0, scale=1.0, **k):
        """Part with a tiling surface. scale above 1 makes the pattern bigger."""
        if scale != 1:
            q = bm.loops.layers.uv.active
            if q:
                for f in bm.faces:
                    for l in f.loops: l[q].uv /= scale
        return s.add(bm, layer, (1, 1, 1) if own else tint, emis=1.0 if own else min(glow, .94), rough=min(rough, 2) * .48, wear=wear, jit=k.pop('jit', .04), **k)
    def p(s, bm, tint=(.5, .5, .5), rough=1.0, wear=.5, own=False, m=None, at=None, jit=.03, paint=None):
        """Part from the picture: the loops already carry suv() places."""
        M = m if m is not None else T(*at) if at else Matrix(); src = bm.loops.layers.uv.active; k = 1 + R.uniform(-jit, jit); vm = {}; flip = M.determinant() < 0
        for v in bm.verts:
            n = s.bm.verts.new(M @ v.co); c = (1, 1, 1) if own else (paint(n.co) if paint else tint); n[s.col] = (*(min(x * k, 1) for x in c), 1); n[s.mat] = (0, 1.0 if own else 0, wear, 1.04 + min(rough, 1.95) * .48); vm[v] = n
        for f in bm.faces:
            vs = [vm[v] for v in f.verts]
            try: nf = s.bm.faces.new(vs[::-1] if flip else vs)
            except ValueError: continue
            nf.smooth = True
            for l, o in zip(nf.loops, list(f.loops)[::-1] if flip else f.loops): l[s.uv].uv = o[src].uv
        bm.free(); return s
def sheet(rows, uv, out=None):
    """Grid of points with uv(i, j) in the picture."""
    bm = bmesh.new(); L = bm.loops.layers.uv.new('uv'); g = [[bm.verts.new(p) for p in r] for r in rows]
    for j in range(len(g) - 1):
        for i in range(len(g[0]) - 1):
            q = [(j, i), (j, i + 1), (j + 1, i + 1), (j + 1, i)]; co = [g[a][b].co for a, b in q]; keep = [k for k in range(4) if (co[k] - co[k - 1]).length > 1e-4]
            if len(keep) < 3: continue
            f = bm.faces.new([g[q[k][0]][q[k][1]] for k in keep])
            for l, k in zip(f.loops, keep): l[L].uv = uv(q[k][1], q[k][0])
    return facing(bm, out) if out else bm
def panel(w, h, cell, n=1, bump=0, u0=0, u1=1, v0=0, v1=1):
    """Upright picture of one cell, centred, looking toward -y."""
    return sheet([[(-w / 2 + w * i / n, -bump, -h / 2 + h * j) for i in range(n + 1)] for j in (0, 1)], lambda i, j: suv(cell, u0 + (u1 - u0) * i / n, v0 + (v1 - v0) * j), lambda c: (0, -1, 0))
def rrect(w, d, r, seg=4):
    """Rounded rectangle, counter-clockwise, from the middle of the back side."""
    o = [(0, -d / 2)]
    for cx, cy, a0 in ((w / 2 - r, -d / 2 + r, -pi / 2), (w / 2 - r, d / 2 - r, 0), (-w / 2 + r, d / 2 - r, pi / 2), (-w / 2 + r, -d / 2 + r, pi)): o += [(cx + math.cos(a0 + pi / 2 * i / seg) * r, cy + math.sin(a0 + pi / 2 * i / seg) * r) for i in range(seg + 1)]
    return o + [(0, -d / 2)]
def walls(ring_, z0, z1, u0=0, cell='wall', top=1.0, taper=1.0, splits=3.2):
    """Plated wall along a closed outline. The picture runs on round the corners in real size."""
    pts = [Vector(ring_[0])]
    for q in ring_[1:]: a = pts[-1]; q = Vector(q); k = max(1, math.ceil((q - a).length / splits)); pts += [a.lerp(q, i / k) for i in range(1, k + 1)]
    L = [0]; [L.append(L[-1] + (b - a).length) for a, b in zip(pts, pts[1:])]; sx, sz = SIZE[cell]; n = max(1, round((z1 - z0) / 1.6)); zs = [z0 + (z1 - z0) * j / n for j in range(n + 1)]; k = lambda z: 1 + (taper - 1) * (z - z0) / (z1 - z0)
    return sheet([[(p.x * k(z), p.y * k(z), z) for p in pts] for z in zs], lambda i, j: suv(cell, u0 + L[i] / sx, top - (z1 - zs[j]) / sz), lambda c: (c.x, c.y, 0) if abs(c.x) + abs(c.y) > 1e-6 else (1, 0, 0))
def plate(ring_, z, cell='deck', down=False, step=2.5):
    """Flat deck inside an outline, cut into strips across, so shade can settle on it."""
    pts = [Vector(p) for p in ring_[:-1]]; y0, y1 = min(p.y for p in pts), max(p.y for p in pts); n = max(1, round((y1 - y0) / step)); cx = sum(p.x for p in pts) / len(pts); rows = []; e = 1e-4
    for j in range(n + 1):
        y = min(max(y0 + (y1 - y0) * j / n, y0 + e), y1 - e); xs = []
        for a, b in zip(pts, pts[1:] + pts[:1]):
            if (a.y - y) * (b.y - y) < 0: xs.append(a.x + (b.x - a.x) * (y - a.y) / (b.y - a.y))
        lo, hi = (min(xs), max(xs)) if len(xs) > 1 else (cx, cx); m = 6; rows.append([(lo + (hi - lo) * i / m, y0 + (y1 - y0) * j / n, z) for i in range(m + 1)])
    sx, sz = SIZE[cell]; return sheet(rows, lambda i, j: suv(cell, rows[j][i][1] / sx + 3, 1 - abs(rows[j][i][0] - cx) / sz * .98), lambda c: (0, 0, -1 if down else 1))
def poly_tube(pts, r, seg=5, cap=False, closed=False):
    """Cheap round bar along points: no extra rings on straight runs."""
    P = [Vector(p) for p in pts]; n = len(P); rows = []; L = [0]; [L.append(L[-1] + (b - a).length) for a, b in zip(P, P[1:])]
    d = lambda i: ((P[min(i + 1, n - 1)] - P[i]).normalized() + (P[i] - P[max(i - 1, 0)]).normalized()).normalized(); t = d(0); x = t.cross(Vector((0, 0, 1)) if abs(t.z) < .9 else Vector((0, 1, 0))).normalized()
    for i in range(n): t = d(i); x = (x - t * x.dot(t)).normalized(); y = t.cross(x); rows.append([P[i] + (x * math.cos(a) + y * math.sin(a)) * r for k in range(seg) for a in [2 * pi * k / seg]])
    return _strip(rows, True, lambda i, j: (i / seg * 2 * pi * r, L[j]), cap, cap)
def rail(m, pts, h=1.05, step=1.6, tint=(.72, .72, .68), bars=(.38, .72, 1), r=.03, layer='plain', post=.034, seg=3):
    """Ship's railing along a line: posts and three bars."""
    P = [Vector(p) for p in pts]; at = [P[0]]; P = [P[0]] + [b for a, b, c in zip(P, P[1:], P[2:]) if (b - a).normalized().dot((c - b).normalized()) < .9995] + [P[-1]]
    for a, b in zip(P, P[1:]): k = max(1, round((b - a).length / step)); at += [a.lerp(b, i / k) for i in range(1, k + 1)]
    for q in at: m.t(poly_tube([q, q + Vector((0, 0, h))], post, seg), layer, tint, wear=0)
    for b in bars: m.t(poly_tube([p + Vector((0, 0, h * b)) for p in P], r, seg), layer, tint, wear=0)
def stairs(m, a, b, w=.75, tint=(.6, .6, .57)):
    """Steep ship's ladder from a up to b, with strings, treads and handrails."""
    a, b = Vector(a), Vector(b); d = b - a; f = Vector((d.x, d.y, 0)).normalized(); s = Vector((f.y, -f.x, 0)); n = max(3, round(d.z / .27))
    for q in (-w / 2, w / 2):
        o = s * q; m.t(poly_tube([a + o, b + o], .05, 4), 'plain', tint, wear=0); m.t(poly_tube([a + o + Vector((0, 0, .9)), b + o + Vector((0, 0, .9))], .025, 4), 'plain', tint, wear=0)
        for k in (.05, .95): p = a + d * k + o; m.t(poly_tube([p, p + Vector((0, 0, .9))], .022, 4), 'plain', tint, wear=0)
    for i in range(1, n): M = Matrix.Translation(a + d * i / n) @ f.to_track_quat('Y', 'Z').to_matrix().to_4x4(); m.t(box(w, .22, .03, 0), 'steel', (.3, .3, .3), m=M, wear=0)
def letters(s, size, space=1.05, depth=0, cut=.8):
    """Flat lettering in the xz plane, reading along +x, looking toward -y. Long pieces are cut so it can follow a curve."""
    c = bpy.data.curves.new('t', 'FONT'); c.body = s; c.size = size; c.align_x = 'CENTER'; c.align_y = 'CENTER'; c.resolution_u = 2; c.space_character = space
    c.font = bpy.data.fonts.load(os.path.join(OUT, '../../fonts/barlow-800.woff2'), check_existing=True)  # OFL, see CREDITS.md
    o = bpy.data.objects.new('t', c); bpy.context.collection.objects.link(o); me = bpy.data.meshes.new_from_object(o.evaluated_get(bpy.context.evaluated_depsgraph_get())); bm = bmesh.new(); bm.from_mesh(me); bpy.data.objects.remove(o); bpy.data.curves.remove(c); bpy.data.meshes.remove(me)
    bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=size * .012); bmesh.ops.dissolve_limit(bm, angle_limit=.03, verts=bm.verts, edges=bm.edges); bmesh.ops.triangulate(bm, faces=bm.faces); xs = [v.co.x for v in bm.verts]; x = min(xs) + cut
    while cut and x < max(xs): bmesh.ops.bisect_plane(bm, geom=bm.verts[:] + bm.edges[:] + bm.faces[:], plane_co=(x, 0, 0), plane_no=(1, 0, 0)); x += cut
    for v in bm.verts: v.co = Vector((v.co.x, -depth, v.co.y))
    return facing(bm, lambda c: (0, -1, 0))
def stencil(m, bm, at_, tint, out, **k):
    """Lays lettering on a surface: at_(x, z) -> point."""
    for v in bm.verts: v.co = Vector(at_(v.co.x, v.co.z))
    facing(bm, out); m.t(bm, 'plain', tint, wear=0, **k)
def window(m, M, w, h, lit=False, frame=(.62, .62, .58), glass=(.012, .02, .026), d=.05, r=.0):
    """Framed pane looking toward -y of M. The frame stands proud and the glass sits back."""
    f = .07; o = [(-w / 2 - f, -h / 2 - f), (w / 2 + f, -h / 2 - f), (w / 2 + f, h / 2 + f), (-w / 2 - f, h / 2 + f)]; i = [(-w / 2, -h / 2), (w / 2, -h / 2), (w / 2, h / 2), (-w / 2, h / 2)]
    rows = [[(x, 0, z) for x, z in o + o[:1]], [(x * .985, -d, z * .985) for x, z in o + o[:1]], [(x, -d, z) for x, z in i + i[:1]], [(x, -.004, z) for x, z in i + i[:1]]]
    m.t(_strip(rows, False, lambda a, b: (a * .4, b * .1)), 'plain', frame, m=M, wear=.3); g = bmesh.new(); g.faces.new([g.verts.new((x, -.006, z)) for x, z in i]); m.t(g, 'plain', (.95, .66, .34) if lit else glass, m=M, rough=.12, wear=0, glow=.55 if lit else 0, jit=0)
LOOK = {'-y': 0, 'x': pi / 2, 'y': pi, '-x': -pi / 2}
def face(x, y, z, d): return T(x, y, z) @ Rot(z=LOOK[d])
def fit(m, lo, hi):
    """Last step of every piece: no picture place may be below zero (the pack would shift them all), then prints how the result sits in the old box."""
    lu = lv = lt = 0
    for f in m.bm.faces:
        sh = f.verts[0][m.mat].w > 1
        for l in f.loops:
            u, v = l[m.uv].uv
            if sh: lu = min(lu, u); lv = min(lv, v)
            else: lt = min(lt, u, v)
    assert lv >= 0; ku = math.ceil(-lu / 64) * 64; kt = math.ceil(-lt)
    for f in m.bm.faces:
        k = Vector((ku, 0)) if f.verts[0][m.mat].w > 1 else Vector((kt, kt))
        if len(f.verts) == 3 and f.calc_area() < 1e-6 and all(l[m.uv].uv.length < 1e-6 for l in f.loops) and (f.verts[0].co - Vector((0, 0, .3))).length < .01: continue
        for l in f.loops: l[m.uv].uv += k
    a = [min(v.co[i] for v in m.bm.verts) for i in range(3)]; b = [max(v.co[i] for v in m.bm.verts) for i in range(3)]; print('BOX', m.name, [round(q, 2) for q in a], [round(q, 2) for q in b], 'old', lo, hi)
def lamp(m, at, r=.18, tint=(1, .86, .62), glow=.9, seg=8): m.t(ball(r, seg, 5), 'plain', tint, at=at, glow=glow, wear=0, rough=.4, jit=0)
def ladder(m, x, y, z0, z1, w=.45, rot=0, tint=(.55, .55, .5), step=.3, r=.025):
    """Upright ladder, cheap enough to stand on every mast."""
    M = T(x, y, 0) @ Rot(z=rot)
    for q in (-w / 2, w / 2): m.t(poly_tube([(q, 0, z0), (q, 0, z1)], r, 4), 'plain', tint, m=M, wear=0)
    for i in range(1, int((z1 - z0) / step)): m.t(poly_tube([(-w / 2, 0, z0 + i * step), (w / 2, 0, z0 + i * step)], r * .8, 3), 'plain', tint, m=M, wear=0)
def lattice(m, a, b, w0, w1, bays, r=.12, rb=.06, tint=(.5, .4, .1), layer='plain', up=(0, 0, 1), seg=5, cross=False, h0=None, h1=None):
    """Four-sided truss from a to b: corner tubes, frames and diagonals. w = width, h = height at both ends."""
    a, b = Vector(a), Vector(b); d = (b - a).normalized(); x = d.cross(Vector(up)); x = x.normalized() if x.length > .01 else Vector((1, 0, 0)); y = x.cross(d).normalized(); h0 = h0 or w0; h1 = h1 or w1
    c = lambda t, sx, sy: a.lerp(b, t) + x * sx * (w0 + (w1 - w0) * t) / 2 + y * sy * (h0 + (h1 - h0) * t) / 2; K = [(-1, -1), (1, -1), (1, 1), (-1, 1)]
    for k in K: m.t(poly_tube([c(0, *k), c(1, *k)], r, seg), layer, tint, wear=.3)
    for i in range(bays + 1):
        t = i / bays
        for q in range(4):
            k, l = K[q], K[(q + 1) % 4]; m.t(poly_tube([c(t, *k), c(t, *l)], rb, 4), layer, tint, wear=0)
            if i < bays:
                s = (k, l) if (i + q) % 2 else (l, k); m.t(poly_tube([c(t, *s[0]), c((i + 1) / bays, *s[1])], rb, 4), layer, tint, wear=0)
                if cross: m.t(poly_tube([c(t, *s[1]), c((i + 1) / bays, *s[0])], rb, 4), layer, tint, wear=0)
def girder(m, a, b, w, h, tint, cell='wall', rough=1, up=(0, 0, 1), own=False, n=None, flange=0):
    """Box girder with real plate work on all four sides, ends closed."""
    a, b = Vector(a), Vector(b); L = (b - a).length; d = (b - a) / L; x = d.cross(Vector(up)); x = x.normalized() if x.length > .01 else Vector((1, 0, 0)); y = x.cross(d).normalized(); e = min(w, h) * .07; o = [(-w / 2 + e, -h / 2), (w / 2 - e, -h / 2), (w / 2, -h / 2 + e), (w / 2, h / 2 - e), (w / 2 - e, h / 2), (-w / 2 + e, h / 2), (-w / 2, h / 2 - e), (-w / 2, -h / 2 + e)]
    n = n or max(1, round(L / 4)); per = [0]; [per.append(per[-1] + math.dist(p, q)) for p, q in zip(o, o[1:] + o[:1])]; u0 = R.random(); sx, sz = SIZE[cell]; rows = []
    for j in range(n + 1): c = a + d * L * j / n; rows.append([c + x * p + y * q for p, q in o + o[:1]])
    m.p(sheet(rows, lambda i, j: suv(cell, u0 + L * j / n / sx, .02 + .96 * (abs((per[i] / per[-1]) * 2 - 1))), lambda c: c - a - d * (c - a).dot(d)), tint, rough, own=own)
    for q, s in ((a, -1), (b, 1)): bm = bmesh.new(); f = bm.faces.new([bm.verts.new(q + x * i + y * j) for i, j in o]); m.t(facing(bm, lambda c, s=s: d * s), 'paintrust', tint, wear=0, own=own)
    if flange:
        for t in range(1, max(1, int(L / flange))): c = a + d * t * flange; ring_ = [(p * 1.06, q * 1.06) for p, q in o]; rows = [[c + d * z + x * p + y * q for p, q in ring_ + ring_[:1]] for z in (-.05, .05)]; m.t(facing(_strip(rows, False, lambda i, j: (i, j)), lambda v, c=c: v - c - d * (v - c).dot(d)), 'paintrust', tint, wear=.5, own=own)
def walkway(m, a, b, w=1.0, tint=(.36, .37, .35), rails=(1, 1), rt=(.6, .48, .1), step=2.2):
    """Grating with handrails from a to b."""
    a, b = Vector(a), Vector(b); d = b - a; L = d.length; s = Vector((d.y, -d.x, 0)).normalized() * w / 2; n = max(1, round(L / w / 1.2))
    for z, up in ((0, 1), (-.06, -1)): m.p(sheet([[a + d * i / n - s + Vector((0, 0, z)), a + d * i / n + s + Vector((0, 0, z))] for i in range(n + 1)], lambda i, j: suv('grille', i, j % 2), lambda c, up=up: (0, 0, up)), tint)
    for q, on in ((-1, rails[0]), (1, rails[1])): m.t(poly_tube([a + s * q - Vector((0, 0, .09)), b + s * q - Vector((0, 0, .09))], .08, 4), 'plain', tint, wear=0); on and rail(m, [a + s * q, b + s * q], 1.05, step, rt)

def cut(bm, *tools):
    """Real holes: takes the tools away from a closed shape. Cut faces keep the shape's own surface."""
    def ob(b): me = bpy.data.meshes.new('c'); b.to_mesh(me); b.free(); o = bpy.data.objects.new('c', me); bpy.context.collection.objects.link(o); return o
    if not bm.loops.layers.uv.active: bm.loops.layers.uv.new('uv')
    a = ob(bm); T_ = []
    for t in tools:
        if not t.loops.layers.uv.active: t.loops.layers.uv.new('uv')
        b = ob(t); T_.append(b); k = a.modifiers.new('b', 'BOOLEAN'); k.object = b; k.operation = 'DIFFERENCE'; k.solver = 'EXACT'
    ev = a.evaluated_get(bpy.context.evaluated_depsgraph_get()); me = ev.to_mesh(); r = bmesh.new(); r.from_mesh(me); ev.to_mesh_clear()
    for o in [a] + T_: bpy.data.objects.remove(o)
    return r
def smooth_rows(st, n):
    """More stations on a soft curve through the given ones."""
    q = [st[0]] + list(st) + [st[-1]]; o = []
    for i in range(1, len(q) - 2):
        a, b, c, d = (Vector(v) for v in (q[i - 1], q[i], q[i + 1], q[i + 2])); k = max(1, round((c[0] - b[0]) / (st[-1][0] - st[0][0]) * n + .6))
        for j in range(k): t = j / k; v = .5 * ((2 * b) + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t ** 3); o.append(tuple(v))
    return o + [tuple(st[-1])]
def wells(bm, axles, r, z):
    """Takes the inside of the wheel arches off a cut body, so it can be painted black: returns it as its own shape."""
    on = lambda f: any(all(abs(math.hypot(v.co.y - y, v.co.z - z) - r) < .004 for v in f.verts) or (f.normal.x and abs(abs(f.normal.x) - 1) < .01 and all(math.hypot(v.co.y - y, v.co.z - z) < r + .004 for v in f.verts)) for y in axles)
    bm.normal_update(); q = bm.copy(); bmesh.ops.delete(q, geom=[f for f in q.faces if not on(f)], context='FACES'); bmesh.ops.delete(bm, geom=[f for f in bm.faces if on(f)], context='FACES'); return q
def shell(stations, prof, crown=.02, closed=True):
    """Car body from front to back. stations: (y, half width, underside z, top z). prof: (share of width, share of height) up the side, sill to roof edge."""
    rows = []
    for y, w, z0, z1 in stations: h = z1 - z0; half = [(w * a, y, z0 + h * b) for a, b in prof]; rows.append([(0, y, z0)] + half + [(w * prof[-1][0] * .5, y, z1 + crown), (0, y, z1 + crown * 1.25), (-w * prof[-1][0] * .5, y, z1 + crown)] + [(-x, a, b) for x, a, b in half[::-1]])
    bm = _strip(rows, True, lambda i, j: (i * .15, stations[j][0]), True, True); bmesh.ops.recalc_face_normals(bm, faces=bm.faces); return bm
def wheel(m, x, y, r, w, rim=(.5, .51, .52), spokes=5, side=1, tint=(.022, .022, .024)):
    """Tyre with tread and shoulders, pressed rim, nuts and brake."""
    M = T(x, y, r) @ Rot(y=side * pi / 2); q = [(r * .62, -w * .42), (r * .78, -w * .5), (r * .93, -w * .47), (r * .985, -w * .36), (r, -w * .2), (r, w * .2), (r * .985, w * .36), (r * .93, w * .47), (r * .78, w * .5), (r * .62, w * .42)]
    m.t(lathe(q[1:9], 16), 'plain', tint, m=M, rough=1.3, wear=0); m.t(lathe([(0, w * .3), (r * .12, w * .31), (r * .17, w * .27), (r * .3, w * .2), (r * .52, w * .26), (r * .57, w * .43), (r * .8, w * .46)], 14), 'steel', rim, m=M, wear=.3)
    for i in range(spokes): a = 2 * pi * i / spokes; m.t(prism([(r * .1, w * .3), (r * .56, w * .38), (r * .56, w * .24), (r * .1, w * .2)], r * .15, 0), 'steel', rim, m=M @ Rot(z=a), wear=.3); m.t(cyl(r * .13, w * .02, 6, 0), 'plain', (.01, .01, .01), m=M @ Rot(z=a + pi / spokes) @ T(0, r * .4, w * .24), wear=0)
# ---- lighter builds. (thinner than this goes, smaller than this goes, triangles): x_mid from src/render/kitShips.ts STEPS on, x_far where only the outline is left.
LIGHT = {'freighter': ((.3, .9, 5500), (2.0, 5, 800)), 'ship2': ((.3, .8, 4200), (2.0, 5, 750)), 'rig': ((.36, 1.0, 6000), (1.8, 7, 950)), 'crane': ((.3, .9, 3000), (.7, 2.5, 700)), 'lighthouse': ((.14, .4, 9000), (1.0, 2, 650)), 'station': ((.05, .15, 3200), (.3, 1.0, 380)),
    'crate': ((0, 0, 100),), 'adrift': ((.1, .4, 420),), 'navbuoy': ((.05, .16, 900),), 'sail': ((.02, .16, 1000),), 'car': ((.04, .16, 1300),), 'van': ((.04, .16, 1800),), 'vending': ((.03, .1, 2600),), 'scaffold': ((.03, .3, 1500),), 'bus': ((.06, .22, 2300),), 'snowcat': ((.04, .14, 3000),)}
def lighter(m, name, thin, small, tris):
    """Copy without what is too small to see from there: rods, rails, ladders, letters; then thinned to so many triangles."""
    o = Machine.__new__(Machine); o.name = name; o.trip = False; bm = m.bm.copy(); bmesh.ops.triangulate(bm, faces=bm.faces[:]); bm.verts.ensure_lookup_table(); seen = set(); gone = []; pin = None
    for v0 in bm.verts:
        if v0 in seen: continue
        isl = [v0]; seen.add(v0)
        for v in isl:
            for e in v.link_edges:
                w = e.other_vert(v)
                if w not in seen: seen.add(w); isl.append(w)
        P = np.array([v.co for v in isl]); c = P - P.mean(0)
        if len(isl) == 3 and np.abs(c).max() < .003: pin = isl; continue
        ax = np.linalg.eigh(c.T @ c)[1]; d = sorted(np.ptp(P @ ax, axis=0))  # size along its own axes, so a leaning rod counts as thin
        if d[1] < thin or d[2] < small: gone += isl
    bmesh.ops.delete(bm, geom=gone, context='VERTS'); n = len(bm.faces); me = bpy.data.meshes.new('l'); bm.to_mesh(me); bm.free()
    if n > tris:
        ob = bpy.data.objects.new('l', me); bpy.context.collection.objects.link(ob); q = ob.modifiers.new('d', 'DECIMATE'); q.ratio = tris / n; q.use_collapse_triangulate = True; ev = ob.evaluated_get(bpy.context.evaluated_depsgraph_get()); o.bm = bmesh.new(); o.bm.from_mesh(ev.to_mesh(preserve_all_data_layers=True, depsgraph=bpy.context.evaluated_depsgraph_get())); ev.to_mesh_clear(); bpy.data.objects.remove(ob)
    else: o.bm = bmesh.new(); o.bm.from_mesh(me)
    L = o.bm.verts.layers.float_color; o.uv = o.bm.loops.layers.uv.active or o.bm.loops.layers.uv[0]; o.col = L.get('col') or L[0]; o.mat = L.get('mat') or L[1]
    if not any(f.calc_area() < 1e-6 and all(l[o.uv].uv.length < 1e-6 for l in f.loops) for f in o.bm.faces):  # the pin went with the thinning
        a = [o.bm.verts.new((i * .001, 0, .3 + j * .001)) for i, j in ((0, 0), (1, 0), (0, 1))]
        for v in a: v[o.col] = (.1, .1, .1, 1); v[o.mat] = (0, 0, 0, .48)
        for l in o.bm.faces.new(a).loops: l[o.uv].uv = (0, 0)
    for v in o.bm.verts: k = v[o.mat]; v[o.mat] = (round(k[0]), k[1], k[2], k[3])
    return o
def packed(pk, m, ao):
    extra = [outline(m, m.name + s, *OUTLINE[m.name]) if s == '_far' and m.name in OUTLINE else lighter(m, m.name + s, *a) for s, a in zip(('_mid', '_far'), LIGHT[m.name])]; pk.add(m, lods=(1,), ao=ao, sharp=.6)
    for e in extra: pk.add(e, lods=(1,), ao=ao, sharp=.9)
# Outlines for the haze: (thinner goes, shorter goes, triangles for each big curved part such as a hull)
OUTLINE = {'freighter': (1.1, 9, 260, 30), 'ship2': (.68, 9.5, 200, 25), 'rig': (.3, 13, 60, 99), 'lighthouse': (.9, 2.4, 40, 3)}  # last: a curved part is at least this long
def outline(m, name, thin, small, curved, big):
    """Stand-in for beyond about 800 m. Thinning everything at once eats whole decks, so every part is judged alone: what fills its box becomes that box, long curved parts are thinned by themselves."""
    o = Machine(name); bm = m.bm.copy(); bmesh.ops.triangulate(bm, faces=bm.faces[:]); seen = set(); uv = bm.loops.layers.uv.active; col = bm.verts.layers.float_color['col']; mat = bm.verts.layers.float_color['mat']
    for v0 in bm.verts:
        if v0 in seen: continue
        isl = [v0]; seen.add(v0)
        for v in isl:
            for e in v.link_edges:
                w = e.other_vert(v)
                if w not in seen: seen.add(w); isl.append(w)
        P = np.array([v.co for v in isl]); c = P.mean(0); Q = P - c; best = None
        if np.abs(Q).max() < .003: continue
        for A in (np.eye(3), np.linalg.eigh(Q.T @ Q)[1]):
            q = Q @ A; s = np.ptp(q, axis=0); k = (np.prod(s + .02), A, s, c + A @ ((q.max(0) + q.min(0)) / 2)); best = k if best is None or k[0] < best[0] * .8 else best
        _, A, s, mid = best; d = sorted(s)
        if d[1] < thin or d[2] < small: continue
        F = {f for v in isl for f in v.link_faces}; area = sum(f.calc_area() for f in F); full = 2 * (s[0] * s[1] + s[1] * s[2] + s[0] * s[2]); mean = np.mean([v[col] for v in isl], axis=0)[:3]; mt = np.mean([v[mat] for v in isl], axis=0); ly = max(set(round(v[mat][0]) for v in isl), key=lambda k: sum(round(v[mat][0]) == k for v in isl))
        if d[2] > big and d[1] > 1.5 and d[0] > 1.5 and len(F) > 60:  # hull, tower, rock
            sub = bmesh.new(); L = sub.loops.layers.uv.new('uv'); C, M_ = (sub.verts.layers.float_color.new(n) for n in ('col', 'mat')); vm = {}
            for v in isl: n = sub.verts.new(v.co); n[C] = v[col]; n[M_] = v[mat]; vm[v] = n
            for f in F:
                try: g = sub.faces.new([vm[v] for v in f.verts])
                except ValueError: continue
                g.smooth = True
                for l, q in zip(g.loops, f.loops): l[L].uv = q[uv].uv
            bmesh.ops.remove_doubles(sub, verts=sub.verts, dist=.01); me = bpy.data.meshes.new('o'); sub.to_mesh(me); n = curved if d[2] > 25 else curved // 2; ob = bpy.data.objects.new('o', me); bpy.context.collection.objects.link(ob); q = ob.modifiers.new('d', 'DECIMATE'); q.ratio = min(1, n / max(1, len(sub.faces))); ev = ob.evaluated_get(bpy.context.evaluated_depsgraph_get()); r = bmesh.new(); r.from_mesh(ev.to_mesh()); ev.to_mesh_clear(); bpy.data.objects.remove(ob); sub.free()
            L = r.loops.layers.uv.active; C = r.verts.layers.float_color['col']; M_ = r.verts.layers.float_color['mat']; vm = {}
            for v in r.verts: n = o.bm.verts.new(v.co); n[o.col] = v[C]; k = v[M_]; n[o.mat] = (round(k[0]), k[1], 0, k[3]); vm[v] = n
            for f in r.faces:
                g = o.bm.faces.new([vm[v] for v in f.verts]); g.smooth = True
                for l, q in zip(g.loops, f.loops): l[o.uv].uv = q[L].uv
            r.free(); continue
        b = bmesh.new(); bmesh.ops.create_cube(b, size=1); bmesh.ops.scale(b, vec=[max(.05, x) for x in s], verts=b.verts); R_ = Matrix(A.tolist()); R_ = R_ if R_.determinant() > 0 else R_ @ Matrix.Diagonal((1, 1, -1))
        o.t(b, LAYERS[ly] if mt[3] < 1 else 'plain', tuple(float(x) for x in mean), m=Matrix.Translation(Vector(mid)) @ R_.to_4x4(), own=mt[1] > .985, glow=0 if mt[1] > .94 else float(mt[1]), rough=1, wear=0, jit=0)
    bm.free(); return o
