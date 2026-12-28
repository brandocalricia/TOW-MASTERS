# Hard-surface modelling kit for Tow Masters. Runs inside headless Blender.
# Axes while modelling: x = right, y = forward (bow), z = up, metres. Export turns that into x, y up, z = -forward.
# Every face carries a surface class (gel, chrome, wood...), a colour and metric UVs. Ambient occlusion goes in colour alpha.
import bpy, bmesh, math, random, json, struct, os
import numpy as np
from mathutils import Vector as V, Matrix, noise
from mathutils.bvhtree import BVHTree

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '../../..'))
SURF = ['gel', 'tint', 'flake', 'chrome', 'steel', 'plast', 'rubber', 'vinyl', 'wood', 'deck', 'carbon', 'glass', 'lens', 'rust', 'fabric', 'graphic', 'skin',
        'hull', 'hullt', 'hullf', 'hullr', 'ink', 'inkt']  # outer skin of a boat that a paint scheme covers (white, tinted, flake, rust), and lettering on it
pi, tau = math.pi, math.tau
DECAL = .5  # colour alpha of paint and pads laid on another surface; the game lifts these a little more with distance
sin, cos = math.sin, math.cos

def lin(h):
    if not isinstance(h, str): return h
    h = h.lstrip('#'); c = [int(h[i:i + 2], 16) / 255 for i in (0, 2, 4)]
    return tuple(x / 12.92 if x <= 0.04045 else ((x + 0.055) / 1.055) ** 2.4 for x in c)
def lerp(a, b, t): return a + (b - a) * t
def clamp(x, a=0., b=1.): return max(a, min(b, x))
def smooth(a, b, x): t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t)

# ---------- curves
def spline(pts, n, closed=False, dens=24):
    """Smooth curve through points, n samples evenly spaced along its length."""
    p = [V(q) if len(q) == 3 else V((q[0], q[1], 0)) for q in pts]; m = len(p)
    if m == 2 and not closed: return [p[0].lerp(p[1], i / (n - 1)) for i in range(n)]
    out = []
    segs = m if closed else m - 1
    for i in range(segs):
        p1, p2 = p[i], p[(i + 1) % m]
        p0 = p[(i - 1) % m] if closed or i > 0 else p1 + (p1 - p2)
        p3 = p[(i + 2) % m] if closed or i + 2 < m else p2 + (p2 - p1)
        t0, t1 = 0, max(1e-6, (p1 - p0).length ** .5); t2 = t1 + max(1e-6, (p2 - p1).length ** .5); t3 = t2 + max(1e-6, (p3 - p2).length ** .5)
        for k in range(dens):
            t = lerp(t1, t2, k / dens)
            a1 = p0 * ((t1 - t) / (t1 - t0)) + p1 * ((t - t0) / (t1 - t0)); a2 = p1 * ((t2 - t) / (t2 - t1)) + p2 * ((t - t1) / (t2 - t1)); a3 = p2 * ((t3 - t) / (t3 - t2)) + p3 * ((t - t2) / (t3 - t2))
            b1 = a1 * ((t2 - t) / (t2 - t0)) + a2 * ((t - t0) / (t2 - t0)); b2 = a2 * ((t3 - t) / (t3 - t1)) + a3 * ((t - t1) / (t3 - t1))
            out.append(b1 * ((t2 - t) / (t2 - t1)) + b2 * ((t - t1) / (t2 - t1)))
    out.append(p[0] if closed else p[-1])
    return resample(out, n + 1)[:-1] if closed else resample(out, n)
def resample(p, n):
    d = [0.]
    for a, b in zip(p, p[1:]): d.append(d[-1] + (b - a).length)
    out, j = [], 0
    for i in range(n):
        s = d[-1] * i / (n - 1)
        while j < len(d) - 2 and d[j + 1] < s: j += 1
        out.append(p[j].lerp(p[j + 1], clamp((s - d[j]) / max(1e-9, d[j + 1] - d[j]))))
    return out
def curve1(pts, x):
    """Smooth 1D function through (x, y) points."""
    if x <= pts[0][0]: return pts[0][1]
    for (x0, y0), (x1, y1) in zip(pts, pts[1:]):
        if x <= x1:
            i = pts.index((x0, y0)); m0 = 0 if i == 0 else (y1 - pts[i - 1][1]) / (x1 - pts[i - 1][0]); m1 = 0 if i + 2 >= len(pts) else (pts[i + 2][1] - y0) / (pts[i + 2][0] - x0)
            h = x1 - x0; t = (x - x0) / h
            return (2 * t**3 - 3 * t * t + 1) * y0 + (t**3 - 2 * t * t + t) * h * m0 + (-2 * t**3 + 3 * t * t) * y1 + (t**3 - t * t) * h * m1
    return pts[-1][1]
def fillet(pts, r, seg=5, closed=False):
    """Round the corners of a polyline (pipes, panels)."""
    p = [V(q) if len(q) == 3 else V((q[0], q[1], 0)) for q in pts]; n = len(p); out = []
    rs = r if isinstance(r, (list, tuple)) else [r] * n
    for i in range(n):
        if (not closed and i in (0, n - 1)) or rs[i] <= 0: out.append(p[i]); continue
        a, b, c = p[i - 1], p[i], p[(i + 1) % n]; u, w = (a - b), (c - b); lu, lw = u.length, w.length; u.normalize(); w.normalize()
        ang = u.angle(w)
        if ang > pi - .02: out.append(b); continue
        t = min(rs[i] / math.tan(ang / 2), lu * .49, lw * .49); rr = t * math.tan(ang / 2)
        s, e = b + u * t, b + w * t; ctr = b + (u + w).normalized() * (rr / sin(ang / 2))
        for k in range(seg + 1):
            q = s.lerp(e, k / seg) - ctr; out.append(ctr + q.normalized() * rr if k not in (0, seg) else (s if k == 0 else e))
    return out
def rrect(w, h, r, seg=4): return [(q.x, q.y) for q in fillet([(-w / 2, -h / 2), (w / 2, -h / 2), (w / 2, h / 2), (-w / 2, h / 2)], r, seg, True)]
def circle(r, n=24, ry=None): return [(r * cos(tau * i / n), (ry or r) * sin(tau * i / n)) for i in range(n)]

# ---------- parts
class P:
    def __init__(s, bm=None, mat='plast', col='#777777', ang=34):
        s.bm = bm or bmesh.new(); s.ang = ang; s.skin = None  # 'hull': a boat's paint scheme covers it, 'ink': lettering
        s.uv = s.bm.loops.layers.uv.verify(); s.cl = s.bm.loops.layers.float_color.get('c') or s.bm.loops.layers.float_color.new('c')
        if bm is not None: s.paint(mat, col)
    def paint(s, mat=None, col=None, where=None):
        c = lin(col) if col else None
        for f in s.bm.faces:
            if where and not where(f): continue
            if mat: f.material_index = SURF.index(mat)
            if c:
                for l in f.loops: l[s.cl] = (*c, DECAL if abs(l[s.cl][3] - DECAL) < .1 else 1)
        return s
    def boxuv(s, along=None):
        s.bm.normal_update(); vs = [v.co for v in s.bm.verts]
        if along is None:
            ext = [max(v[i] for v in vs) - min(v[i] for v in vs) for i in range(3)]; along = ext.index(max(ext))
        for f in s.bm.faces:
            n = [abs(x) for x in f.normal]; a = n.index(max(n))
            if a == along: u, w = [i for i in range(3) if i != a]
            else: u = along; w = 3 - a - along
            for l in f.loops: l[s.uv].uv = (l.vert.co[u], l.vert.co[w])
        return s
    def xf(s, m): bmesh.ops.transform(s.bm, matrix=m, verts=s.bm.verts); (bmesh.ops.reverse_faces(s.bm, faces=s.bm.faces) if m.determinant() < 0 else None); return s
    def move(s, x=0, y=0, z=0): return s.xf(Matrix.Translation((x, y, z)))
    def rot(s, x=0, y=0, z=0):
        return s.xf(Matrix.Rotation(math.radians(z), 4, 'Z') @ Matrix.Rotation(math.radians(y), 4, 'Y') @ Matrix.Rotation(math.radians(x), 4, 'X'))
    def scale(s, x, y=None, z=None): return s.xf(Matrix.Diagonal((x, x if y is None else y, x if z is None else z, 1)))
    def copy(s): q = P(); q.bm.free(); q.bm = s.bm.copy(); q.uv = q.bm.loops.layers.uv.verify(); q.cl = q.bm.loops.layers.float_color.get('c'); q.ang = s.ang; q.skin = s.skin; return q
    def mirrored(s): return s.copy().xf(Matrix.Diagonal((-1, 1, 1, 1)))
    def add(s, *o):
        for q in flat(o): merge_into(s.bm, q)
        return s
    def warp(s, fn):
        for v in s.bm.verts: v.co = V(fn(v.co))
        return s
    def aim(s, d, up=(0, 0, 1)):
        """Turn the part so its +z axis points along d."""
        return s.xf(V(d).to_track_quat('Z', 'Y').to_matrix().to_4x4())
    def solid(s, t):
        bmesh.ops.recalc_face_normals if False else None
        r = bmesh.ops.solidify(s.bm, geom=s.bm.faces[:], thickness=t); return s
    def smooth_sub(s, n=1):
        me = s.mesh(); o = bpy.data.objects.new('t', me); bpy.context.scene.collection.objects.link(o)
        m = o.modifiers.new('s', 'SUBSURF'); m.levels = n; m.render_levels = n
        return s._apply(o)
    def cut(s, b, op='DIFFERENCE'):
        """Boolean with another part. Faces from the cutter keep the cutter's paint."""
        o = bpy.data.objects.new('a', s.mesh()); c = bpy.data.objects.new('b', b.mesh())
        for x in (o, c): bpy.context.scene.collection.objects.link(x)
        m = o.modifiers.new('b', 'BOOLEAN'); m.object = c; m.operation = op; m.solver = 'EXACT'; m.material_mode = 'INDEX' if hasattr(m, 'material_mode') else m.material_mode
        r = s._apply(o); bpy.data.objects.remove(c); return r
    def _apply(s, o):
        dg = bpy.context.evaluated_depsgraph_get(); dg.update(); e = o.evaluated_get(dg); me = bpy.data.meshes.new_from_object(e, preserve_all_data_layers=True, depsgraph=dg)
        s.bm.free(); s.bm = bmesh.new(); s.bm.from_mesh(me); s.uv = s.bm.loops.layers.uv.verify(); s.cl = s.bm.loops.layers.float_color.get('c'); bpy.data.objects.remove(o); bpy.data.meshes.remove(me); return s
    def mesh(s):
        me = bpy.data.meshes.new('m')
        for x in SURF: me.materials.append(bpy.data.materials.get(x) or bpy.data.materials.new(x))
        s.bm.to_mesh(me); return me
    def tris(s): return sum(len(f.verts) - 2 for f in s.bm.faces)
    def bb(s):
        vs = [v.co for v in s.bm.verts]; return [min(v[i] for v in vs) for i in range(3)], [max(v[i] for v in vs) for i in range(3)]

def flat(o):
    r = []
    for x in (o if isinstance(o, (list, tuple)) else [o]):
        if isinstance(x, (list, tuple)): r += flat(x)
        elif x is not None: r.append(x)
    return r
def merge_into(bm, q):
    me = q.mesh(); q.bm.normal_update()
    sharp_edges(me, q.ang); bm.from_mesh(me); bpy.data.meshes.remove(me)
def sharp_edges(me, ang):
    b = bmesh.new(); b.from_mesh(me); b.normal_update(); a = math.radians(ang)
    for e in b.edges: e.smooth = e.smooth and not (len(e.link_faces) == 2 and e.calc_face_angle(0) > a)
    for f in b.faces: f.smooth = True
    b.to_mesh(me); b.free()
def orient(p, to='out', c=None):
    """Make an open surface face the right way: 'out' from its centre, 'in', 'up', 'down', or a vector."""
    bm = p.bm; bmesh.ops.recalc_face_normals(bm, faces=bm.faces); bm.normal_update()
    ctr = V(c) if c else sum((v.co for v in bm.verts), V()) / max(1, len(bm.verts)); s = 0
    for f in bm.faces:
        m = f.calc_center_median(); a = f.calc_area()
        s += a * (f.normal.dot((m - ctr).normalized()) if to == 'out' else -f.normal.dot((m - ctr).normalized()) if to == 'in' else f.normal.z if to == 'up' else -f.normal.z if to == 'down' else f.normal.dot(V(to)))
    if s < 0: bmesh.ops.reverse_faces(bm, faces=bm.faces)
    return p

# ---------- primitives
def _bevel(bm, r, seg, ang=30, edges=None):
    if r <= 0: return
    bm.normal_update()
    es = edges or [e for e in bm.edges if len(e.link_faces) == 2 and e.calc_face_angle(0) > math.radians(ang)]
    bmesh.ops.bevel(bm, geom=es, offset=r, offset_type='OFFSET', segments=seg, profile=.5, affect='EDGES', clamp_overlap=True)
def box(sx, sy, sz, r=.008, seg=2, mat='plast', col='#777777', at=(0, 0, 0), along=None):
    """Bevelled box centred at `at`."""
    bm = bmesh.new(); bmesh.ops.create_cube(bm, size=1); bmesh.ops.scale(bm, vec=(sx, sy, sz), verts=bm.verts); _bevel(bm, min(r, min(sx, sy, sz) * .49), seg)
    return P(bm, mat, col).boxuv(along).move(*at)
def grid_rows(rows, closed=False, loop=False, mat='plast', col='#777777', paints=None, to='out', ang=34, c=None, capa=False, capb=False, skip=None):
    """Skin over rows of points. closed: each row is a ring. loop: last row joins the first. paints[i] = (mat, col) for the band after row i."""
    p = P(ang=ang); bm = p.bm; n = len(rows[0]); vs = [[bm.verts.new(q) for q in r] for r in rows]
    ul = [0.]; mid = rows[len(rows) // 2]
    for i in range(1, n + 1): ul.append(ul[-1] + (V(mid[i % n]) - V(mid[i - 1])).length)
    vl = [0.]
    for a, b in zip(rows, rows[1:] + rows[:1]): vl.append(vl[-1] + sum((V(x) - V(y)).length for x, y in zip(a, b)) / n)
    for i in range(len(rows) if loop else len(rows) - 1):
        a, b = vs[i], vs[(i + 1) % len(vs)]; m, k = paints[i] if paints and paints[i] else (mat, col); cc = (*lin(k), 1); mi = SURF.index(m)
        for j in range(n if closed else n - 1):
            if skip and skip(i, j): continue
            q = [(a[j], j, i), (a[(j + 1) % n], j + 1, i), (b[(j + 1) % n], j + 1, i + 1), (b[j], j, i + 1)]
            seen, uq = set(), []
            for x in q:
                key = tuple(round(t, 5) for t in x[0].co)
                if key not in seen: seen.add(key); uq.append(x)
            if len(uq) < 3: continue
            try: f = bm.faces.new([x[0] for x in uq])
            except ValueError: continue
            f.material_index = mi
            for l, x in zip(f.loops, uq): l[p.uv].uv = (ul[x[1]], vl[x[2]]); l[p.cl] = cc
    for on, r in ((capa, vs[0]), (capb, vs[-1])):
        if not on: continue
        m, k = on if isinstance(on, tuple) else (mat, col); r2 = []
        for v in r:
            if not r2 or ((v.co - r2[-1].co).length > 1e-5 and (v.co - r2[0].co).length > 1e-5): r2.append(v)
        try: f = bm.faces.new(r2)
        except ValueError: continue
        f.material_index = SURF.index(m); f.normal_update(); a = f.normal.to_track_quat('Z', 'Y').inverted()
        for l in f.loops: q = a @ l.vert.co; l[p.uv].uv = (q.x, q.y); l[p.cl] = (*lin(k), 1)
    bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-5); return orient(p, to, c)
def rev(prof, seg=24, axis='z', mat='plast', col='#777777', ang=34, arc=tau, paints=None):
    """Lathe a (radius, height) profile."""
    full = arc >= tau - 1e-6; m = seg if full else seg + 1
    rows = [[(r * cos(arc * i / seg), r * sin(arc * i / seg), z) for i in range(m)] for r, z in prof]
    p = P(ang=ang); q = grid_rows(rows, full, False, mat, col, paints, 'out', ang)
    if axis == 'y': q.rot(x=-90)
    if axis == 'x': q.rot(y=90)
    return q
def cyl(r, h, axis='z', b=.006, seg=20, r2=None, mat='plast', col='#777777', at=(0, 0, 0)):
    """Capped cylinder or cone with rounded rims, centred."""
    seg = min(seg, max(8, int(300 * max(r, r2 or 0)) + 7)); r2 = r if r2 is None else r2; b = min(b, h * .45, max(r, r2) * .5); k = .3 * b
    pr = ([(0, -h / 2), (max(0, r - b), -h / 2), (r - k, -h / 2 + k), (r, -h / 2 + b), (r2, h / 2 - b), (r2 - k, h / 2 - k), (max(0, r2 - b), h / 2), (0, h / 2)] if max(r, r2) > .06 else [(0, -h / 2), (max(0, r - b), -h / 2), (r, -h / 2 + b), (r2, h / 2 - b), (max(0, r2 - b), h / 2), (0, h / 2)]) if b > 0 else [(0, -h / 2), (r, -h / 2), (r2, h / 2), (0, h / 2)]
    return rev(pr, seg, axis, mat, col).move(*at)
def pipe(ro, ri, h, axis='z', seg=24, b=.003, **k): return rev([(ri, -h / 2), (ro - b, -h / 2), (ro, -h / 2 + b), (ro, h / 2 - b), (ro - b, h / 2), (ri, h / 2), (ri, -h / 2)], min(seg, max(10, int(200 * ro) + 8)), axis, **k)
def ball(r, seg=16, rings=10, mat='plast', col='#777777', at=(0, 0, 0), s=(1, 1, 1)):
    bm = bmesh.new(); bmesh.ops.create_uvsphere(bm, u_segments=seg, v_segments=rings, radius=r); return P(bm, mat, col, 80).boxuv().scale(*s).move(*at)
def torus(R, r, seg=32, rs=10, axis='z', arc=tau, a0=0, **k):
    pts = [(R * cos(a0 + arc * i / seg), R * sin(a0 + arc * i / seg), 0) for i in range(seg if arc >= tau - 1e-6 else seg + 1)]
    t = tube(pts, r, rs, closed=arc >= tau - 1e-6, **k)
    if axis == 'y': t.rot(x=90)
    if axis == 'x': t.rot(y=90)
    return t
def tube(pts, r, seg=10, closed=False, mat='steel', col='#c8ccd0', flat_=1., caps=True, up=None):
    """Swept pipe. r is a number or one radius per point."""
    p = [V(q) for q in pts]; n = len(p); rs = r if isinstance(r, (list, tuple)) else [r] * n; seg = min(seg, 5 if max(rs) < .009 else 6 if max(rs) < .0145 else 8 if max(rs) < .022 else seg); rows = []; nrm = None; frames = []
    for i in range(n):
        t = (p[(i + 1) % n] - p[i - 1]) if closed or 0 < i < n - 1 else (p[1] - p[0] if i == 0 else p[-1] - p[-2]); t.normalize()
        if up: nrm = V(up) - t * t.dot(V(up))
        elif nrm is None: nrm = t.orthogonal()
        else: nrm = nrm - t * t.dot(nrm)
        nrm.normalize(); frames.append((t, nrm.copy(), t.cross(nrm)))
    tw = 0
    if closed and not up:
        a, b = frames[-1][1], frames[0]; a = a - b[0] * b[0].dot(a); tw = math.atan2(a.dot(b[2]), a.dot(b[1]))
    for i in range(n):
        t, a, b = frames[i]; o = -tw * i / n
        rows.append([p[i] + (a * cos(tau * k / seg + o) + b * sin(tau * k / seg + o) * flat_) * rs[i] for k in range(seg)])
    q = grid_rows([[r_[k] for r_ in rows] for k in range(seg)], closed, True, mat, col, None, 'out', 40)
    if caps and not closed:
        for r_ in (rows[0], rows[-1]):
            g = P(); f = g.bm.faces.new([g.bm.verts.new(x) for x in r_]); f.normal_update(); d = (p[0] - p[1]) if r_ is rows[0] else (p[-1] - p[-2])
            if f.normal.dot(d) < 0: f.normal_flip()
            g.paint(mat, col); q.add(g)
    # orientation of a swept tube: check against its own axis
    q.bm.normal_update(); s = 0
    for f in list(q.bm.faces)[:seg * 4 * max(1, n // 8)]:
        m = f.calc_center_median(); i = min(range(n), key=lambda j: (p[j] - m).length_squared); j = i + 1 if i + 1 < n else i - 1
        d = (p[j] - p[i]).normalized(); w = m - p[i]; w -= d * w.dot(d)
        if len(f.verts) == 4: s += f.normal.dot(w)
    if s < 0:
        fs = [f for f in q.bm.faces if len(f.verts) == 4]; bmesh.ops.reverse_faces(q.bm, faces=fs)
    return q
def ext(poly, d, b=.004, seg=2, plane='xy', mat='plast', col='#777777', at=(0, 0, 0), holes=None, along=None):
    """Extrude a 2D outline by d, centred on its plane, bevelled. plane xy: thickness z; xz: thickness y; yz: thickness x."""
    bm = bmesh.new(); vs = [bm.verts.new((q[0], q[1], -d / 2)) for q in poly]; f = bm.faces.new(vs); f.normal_update()
    if f.normal.z > 0: f.normal_flip()
    r = bmesh.ops.extrude_face_region(bm, geom=[f]); bmesh.ops.translate(bm, vec=(0, 0, d), verts=[v for v in r['geom'] if isinstance(v, bmesh.types.BMVert)])
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    if b > 0:
        bm.normal_update(); caps = [e for e in bm.edges if any(abs(g.normal.z) > .99 for g in e.link_faces) and any(abs(g.normal.z) < .5 for g in e.link_faces)]
        _bevel(bm, min(b, d * .45), seg, edges=caps)
    p = P(bm, mat, col, 30).boxuv(along)
    if plane == 'xz': p.xf(Matrix(((1, 0, 0, 0), (0, 0, -1, 0), (0, 1, 0, 0), (0, 0, 0, 1))))
    if plane == 'yz': p.xf(Matrix(((0, 0, 1, 0), (1, 0, 0, 0), (0, 1, 0, 0), (0, 0, 0, 1))))
    return p.move(*at)
def cushion(sx, sy, sz, r=.04, puff=.02, pleats=0, axis='x', mat='vinyl', col='#eeeeee', pipe_col=None, n=3, at=(0, 0, 0), tuft=None):
    if min(sx, sy, sz) < .14 and not pleats: n = 2
    """Upholstered block: rounded, slightly inflated, optional pleats across `axis` and buttons."""
    h = (sx / 2, sy / 2, sz / 2); r = min(r, min(h) * .98)
    def ax(k, m):
        e = [-h[k], -h[k] + r * .3, -h[k] + r]; return e[:2] + [lerp(-h[k] + r, h[k] - r, i / m) for i in range(m + 1)] + [h[k] - r * .3, h[k]]
    m = [max(1, n if d > .18 else 1) for d in (sx, sy, sz)]
    if pleats: m[0 if axis == 'x' else 1] = pleats * 2
    A = [ax(k, m[k]) for k in range(3)]; p = P(ang=60); bm = p.bm; dic = {}
    def vert(q):
        k = tuple(round(x, 5) for x in q)
        if k not in dic: dic[k] = bm.verts.new(q)
        return dic[k]
    for k in range(3):
        a, b = [i for i in range(3) if i != k]
        for sg in (-1, 1):
            for i in range(len(A[a]) - 1):
                for j in range(len(A[b]) - 1):
                    qs = []
                    for u, w in ((i, j), (i + 1, j), (i + 1, j + 1), (i, j + 1)): q = [0, 0, 0]; q[k] = sg * h[k]; q[a] = A[a][u]; q[b] = A[b][w]; qs.append(vert(q))
                    f = bm.faces.new(qs)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    ph = [0 if axis == 'x' else 1][0]; pl = h[ph] - r
    for v in bm.verts:
        o = v.co.copy(); inner = V([clamp(o[k], -h[k] + r, h[k] - r) for k in range(3)]); d = o - inner; q = inner + (d.normalized() * r if d.length > 1e-6 else d)
        fall = [max(0, 1 - (o[k] / h[k]) ** 2) for k in range(3)]
        for k in range(3):
            if abs(o[k]) > h[k] - 1e-5: a, b = [i for i in range(3) if i != k]; q[k] += math.copysign(puff * (fall[a] * fall[b]) ** .5 * (1 if k == 2 else .5), o[k])
        if pleats and abs(o[ph]) <= pl + 1e-5 and h[ph] > r:
            t = (o[ph] + pl) / (2 * pl) * pleats; g = 1 - abs(sin(pi * t)) ** .5
            for k in range(3):
                if k != ph and abs(o[k]) > h[k] - r * .5: q[k] -= math.copysign(.35 * g * min(.02, 2 * pl / pleats * .3), o[k])
        if tuft:
            for tx, ty in tuft:
                if o.z > 0: q.z -= .022 * math.exp(-((o.x - tx) ** 2 + (o.y - ty) ** 2) / .0025)
        v.co = q
    p.paint(mat, col).boxuv()
    if pipe_col:
        rr = max(.004, min(.007, r * .2)); lp = [V((x, y, h[2] - r * .3)) for x, y in rrect(sx - .006, sy - .006, r * .9, 4)]
        p.add(tube(lp, rr, 6, True, 'vinyl', pipe_col))
    if tuft:
        for tx, ty in tuft: p.add(ball(.011, 8, 5, mat, pipe_col or col, (tx, ty, h[2] + puff - .022), (1, 1, .5)))
    return p.move(*at)
def text(s, size, d=.004, mat='gel', col='#111111', font=None, sub=0, shear=0, space=1):
    """Text in the xy plane, centred, thickness d."""
    c = bpy.data.curves.new('t', 'FONT'); c.body = s; c.size = size; c.align_x = 'CENTER'; c.align_y = 'CENTER'; c.resolution_u = 3; c.extrude = d / 2; c.shear = shear; c.space_character = space
    c.font = bpy.data.fonts.load(font or os.path.join(ROOT, 'public/fonts/barlow-800.woff2'), check_existing=True)  # OFL, see CREDITS.md
    o = bpy.data.objects.new('t', c); bpy.context.scene.collection.objects.link(o); dg = bpy.context.evaluated_depsgraph_get(); me = bpy.data.meshes.new_from_object(o.evaluated_get(dg)); bm = bmesh.new(); bm.from_mesh(me); bpy.data.objects.remove(o)
    bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-5); p = P(bm, mat, col, 30).boxuv(0); p.skin = 'ink'
    return p
def slice_(p, step, axis=0):
    lo, hi = p.bb(); x = lo[axis] + step
    while x < hi[axis]:
        co = V(); co[axis] = x; no = V(); no[axis] = 1
        bmesh.ops.bisect_plane(p.bm, geom=p.bm.verts[:] + p.bm.edges[:] + p.bm.faces[:], plane_co=co, plane_no=no); x += step
    return p
def decal(shape, target, at, side='x', off=.003, flip=False, step=.12, skirt=False):
    """Lay a flat xy shape (text, stripe) onto a surface. side 'x': on the starboard side, shape x -> forward (or aft when flip), y -> up. side 'z': on top, x -> right, y -> forward."""
    shape.skin = (shape.skin or 'hull') if target.skin == 'hull' else None
    slice_(shape, step, 0); slice_(shape, step, 1); bvh = BVHTree.FromBMesh(target.bm); bad = []; off = max(off, .003)
    lo = min(v.co.z for v in shape.bm.verts)
    bmesh.ops.delete(shape.bm, geom=[f for f in shape.bm.faces if f.calc_center_median().z < (lo + max(v.co.z for v in shape.bm.verts)) / 2 - 1e-7], context='FACES') if max(v.co.z for v in shape.bm.verts) - lo > 1e-6 else None
    for v in shape.bm.verts:
        a, b = v.co.x, v.co.y
        if side == 'x': o, d = V((at[0], at[1] + (-a if flip else a), at[2] + b)), V((-1, 0, 0))
        elif side == '-x': o, d = V((-at[0], at[1] + (-a if flip else a), at[2] + b)), V((1, 0, 0))
        elif side == 'y': o, d = V((at[0] + a, at[1], at[2] + b)), V((0, 1, 0))
        else: o, d = V((at[0] + a, at[1] + b, at[2])), V((0, 0, -1))
        h = bvh.ray_cast(o, d, 20)
        if h[0] is None: bad.append(v); v.co = o; continue
        n = h[1] if h[1].dot(d) < 0 else -h[1]; v.co = h[0] + n * off
    if bad: bmesh.ops.delete(shape.bm, geom=bad, context='VERTS')
    face = V({'x': (1, 0, 0), '-x': (-1, 0, 0), 'y': (0, -1, 0)}.get(side, (0, 0, 1))); shape.bm.normal_update()
    for f in shape.bm.faces:
        if f.normal.dot(face) < 0: f.normal_flip()
    for _ in range(5): # cut again wherever the flat pieces dip toward a curved surface, so nothing shows through
        cut = []
        for e in shape.bm.edges:
            mid = (e.verts[0].co + e.verts[1].co) / 2; h = bvh.ray_cast(mid + face * .5, -face, 3)
            if h[0] and e.calc_length() > .012 and (mid - h[0]).dot(h[1] if h[1].dot(face) > 0 else -h[1]) < off * .6: cut.append(e)
        if not cut: break
        old = set(shape.bm.verts); bmesh.ops.subdivide_edges(shape.bm, edges=cut, cuts=1, use_grid_fill=True)
        for v in shape.bm.verts:
            if v not in old:
                h = bvh.ray_cast(v.co + face * .5, -face, 3)
                if h[0]: v.co = h[0] + (h[1] if h[1].dot(face) > 0 else -h[1]) * off
        bmesh.ops.triangulate(shape.bm, faces=[f for f in shape.bm.faces if len(f.verts) > 4])
    if skirt: # a pad with thickness: walls down into the surface below
        shape.bm.normal_update(); nv = {v: v.normal.copy() for v in shape.bm.verts}; r = bmesh.ops.extrude_edge_only(shape.bm, edges=[e for e in shape.bm.edges if e.is_boundary]); new = [g for g in r['geom'] if isinstance(g, bmesh.types.BMVert)]
        for v in new:
            q = min((x for e in v.link_edges for x in [e.other_vert(v)] if x in nv), key=lambda x: (x.co - v.co).length, default=None); v.co = v.co - (nv[q] if q else face) * (off + .002)
        bmesh.ops.recalc_face_normals(shape.bm, faces=shape.bm.faces); shape.bm.normal_update()
        if sum(f.normal.dot(face) * f.calc_area() for f in shape.bm.faces) < 0: bmesh.ops.reverse_faces(shape.bm, faces=shape.bm.faces)
    for f in shape.bm.faces:
        for l in f.loops: l[shape.cl] = (*l[shape.cl][:3], 1 if skirt else DECAL)
    return shape
def bolt(r=.012, at=(0, 0, 0), d=(0, 0, 1), mat='steel', col='#aeb4b8', kind='hex'):
    if kind == 'dome': return ball(r, 7, 4, mat, col, s=(1, 1, .55)).aim(d).move(*at)
    q = cyl(r * 1.5, r * .3, 'z', r * .08, 12, mat=mat, col=col); h = cyl(r, r * .9, 'z', r * .15, 6, mat=mat, col=col).move(0, 0, r * .55); return q.add(h).aim(d).move(*at)
def airfoil(c, t, n=9, camber=.02):
    """Closed (x along chord, z) ring, leading edge at +c/2."""
    up, lo = [], []
    for i in range(n + 1):
        x = .5 * (1 - cos(pi * i / n)); y = 5 * t * (.2969 * x**.5 - .126 * x - .3516 * x * x + .2843 * x**3 - .1036 * x**4); m = camber * 4 * x * (1 - x)
        up.append((c / 2 - x * c, (m + y) * c)); lo.append((c / 2 - x * c, (m - y) * c))
    return up + lo[-2:0:-1]
def wing(st, mat='carbon', col='#222222', n=8, camber=.02, thick=.12):
    """Loft along x. st: (x, y, z, chord, twist degrees). Leading edge forward (+y)."""
    rows = []
    for x, y, z, c, tw in st:
        a = math.radians(tw); rows.append([(x, y + u * cos(a) - w * sin(a), z + u * sin(a) + w * cos(a)) for u, w in airfoil(c, thick, n, camber)])
    return grid_rows(rows, True, False, mat, col, None, 'out', 50, capa=True, capb=True)
def strut(st, mat='carbon', col='#222222', n=7, thick=.16):
    """Loft along z (foil mast). st: (z, y, chord)."""
    return grid_rows([[(w, y + u, z) for u, w in airfoil(c, thick, n, 0)] for z, y, c in st], True, False, mat, col, None, 'out', 50, capa=True, capb=True)
def mir(*parts): r = flat(parts); return r + [p.mirrored() for p in r]
def ring(half):
    """Closed ring from a starboard half line, stern to bow."""
    return [V(p) for p in half] + [V((-p[0], p[1], p[2])) for p in reversed(half)]
def handrail(pts, r=.012, posts=None, foot=.03, mat='chrome', col='#dfe3e6', drop=None):
    q = [tube(fillet(pts, .06), r, 8, mat=mat, col=col)]
    for a in (pts[0], pts[-1]): q.append(cyl(.026, .012, 'z', .004, 12, mat=mat, col=col, at=a))
    return q
def cleat(at, yaw=0, s=1., mat='chrome', col='#dfe3e6'):
    q = tube([(0, -.1 * s, .045 * s), (0, -.04 * s, .04 * s), (0, .04 * s, .04 * s), (0, .1 * s, .045 * s)], [.007 * s, .012 * s, .012 * s, .007 * s], 8, mat=mat, col=col)
    for y in (-.032, .032): q.add(cyl(.016 * s, .04 * s, 'z', .003, 10, r2=.01 * s, mat=mat, col=col, at=(0, y * s, .02 * s)))
    return q.add(box(.04 * s, .11 * s, .006, .003, 1, mat, col)).rot(z=yaw).move(*at)
def wheel(R=.18, col='#1a1a1a', hub='#c9ced2', spokes=3, rim='plast', hubmat='chrome', tilt=0, deep=.05):
    """Steering wheel facing +z (toward the driver)."""
    q = torus(R, .015, 36, 10, mat=rim, col=col)
    for i in range(spokes):
        a = tau * i / spokes - pi / 2 * (1 if spokes == 3 else 0); q.add(tube([(.04 * cos(a), .04 * sin(a), -deep), (R * .6 * cos(a), R * .6 * sin(a), -deep * .7), (R * cos(a), R * sin(a), 0)], [.013, .011, .009], 8, flat_=.5, mat=hubmat, col=hub, up=(0, 0, 1)))
    q.add(cyl(.045, .03, 'z', .008, 18, mat=hubmat, col=hub, at=(0, 0, -deep)), cyl(.03, .012, 'z', .003, 18, mat='plast', col='#101010', at=(0, 0, -deep + .018))); return q
def prop(R=.19, blades=3, mat='chrome', col='#d8dadd', hub=.045, pitch=32):
    """Propeller around the y axis, pushing forward."""
    q = rev([(0, .1), (hub * .55, .08), (hub, .03), (hub, -.08), (hub * .8, -.1), (0, -.1)], 18, 'y', mat, col)
    q.rot(x=0)
    for b in range(blades):
        rows = []
        for i in range(6):
            t = i / 5; r = lerp(hub * .8, R, t); c = R * (.75 + .55 * sin(pi * min(1, t * .95 + .12))) * (1 if t < .97 else .62); a = math.radians(lerp(pitch + 28, pitch - 8, t)); sk = .35 * t * t
            ringp = []
            for u, w in airfoil(c, .05 * (1.3 - t), 4, .03):
                g = u * cos(a) - w * sin(a); y = u * sin(a) + w * cos(a); th = g / r * .85 + sk; ringp.append((r * sin(th), y, r * cos(th)))
            rows.append(ringp)
        q.add(grid_rows(rows, True, False, mat, col, None, 'out', 50, capb=True).rot(y=360 * b / blades))
    return q
def gauge(r=.045, face='#0c0d0f', needle='#ff5a2a', bez='chrome'):
    q = pipe(r, r * .86, .014, seg=20, mat=bez, col='#d8dadd'); q.add(cyl(r * .88, .004, 'z', 0, 20, mat='plast', col=face))
    for i in range(9):
        a = math.radians(220 - i * 32); q.add(box(r * .16, r * .05, .001, 0, 1, 'lens', '#e8eef0').move(r * .68, 0, .003).rot(z=math.degrees(a)))
    q.add(box(r * .62, r * .06, .002, 0, 1, 'lens', needle).move(r * .28, 0, .005).rot(z=130), ball(r * .1, 8, 5, 'plast', '#222222', (0, 0, .005))); return q
def rope_coil(R=.16, r=.011, turns=5, col='#d9c79a', seed=1):
    rnd = random.Random(seed); pts = []
    for i in range(turns * 22): a = tau * i / 22; k = R + .02 * sin(a * .31 + seed) + rnd.uniform(-.003, .003); pts.append((k * cos(a), k * sin(a) * 1.05, r + .012 * (i / 22) + .004 * sin(a * 3)))
    return tube(pts, r, 6, mat='fabric', col=col)

# ---------- hull
def hull(lines, spans, n=34, transom=('gel', '#eeeeee')):
    """lines: starboard long lines, keel to sheer, each stern -> bow control points (x, y, z). spans: dict(k, bulge, mat, col) between them.
    Returns (part, sampled lines). bulge may be a list of (t, value)."""
    L = [spline(l, n) if len(l) > 2 else spline(l, n) for l in lines]; rows, paints = [], []
    for i, s in enumerate(spans):
        k = s.get('k', 1); bl = s.get('bulge', 0)
        for a in range(k):
            t = a / k; r = []
            for j in range(n):
                p, q = L[i][j], L[i + 1][j]; x = p.lerp(q, t); d = q - p; b = curve1(bl, j / (n - 1)) if isinstance(bl, list) else bl
                o = V((d.z, 0, -d.x)); o = o.normalized() if o.length > 1e-6 else V((1, 0, 0)); x = x + o * b * 4 * t * (1 - t); x.x = 0 if p.x < 1e-5 and q.x < 1e-5 else max(0, x.x); r.append(x)  # both halves meet on the middle line, bulge or not
            rows.append(r); paints.append((s.get('mat', 'gel'), s.get('col', '#eeeeee')))
    rows.append(L[-1]); st = grid_rows(rows, False, False, paints=paints, to='out', c=(0, sum(p.y for p in L[0]) / n, .3), ang=22)
    out = st.copy().add(st.mirrored())
    bmesh.ops.remove_doubles(out.bm, verts=out.bm.verts, dist=2e-4)
    if transom:
        prof = [r[0] for r in rows]; poly = prof + [V((-p.x, p.y, p.z)) for p in reversed(prof) if p.x > 1e-4]; g = P(ang=22); f = g.bm.faces.new([g.bm.verts.new(p) for p in poly]); f.normal_update()
        if f.normal.y > 0: f.normal_flip()
        bmesh.ops.triangulate(g.bm, faces=g.bm.faces); g.paint(*transom).boxuv(0); out.add(g)
    out.skin = 'hull'; return out, L
def rings(rs, paints=None, to='up', mat='gel', col='#eeeeee', cap=None, ang=30, c=None): return grid_rows(rs, True, False, mat, col, paints, to, ang, c, capb=cap or False)
def floor(half, k=8, camber=0, mat='gel', col='#eeeeee', to='up'):
    """Fills the area between a starboard half line and its mirror."""
    h = [V(p) for p in half]; return grid_rows([[V((p.x * (1 - 2 * i / k), p.y, p.z + camber * (1 - (1 - 2 * i / k) ** 2) * p.x)) for p in h] for i in range(k + 1)], mat=mat, col=col, to=to)
def between(a, b, k, crown=0):
    """k rows between two rings, raised in the middle by crown."""
    return [[p.lerp(q, i / k) + V((0, 0, crown * 4 * (i / k) * (1 - i / k))) for p, q in zip(a, b)] for i in range(k)]
def inset_line(line, dx, dz=0, y0=None, y1=None):
    return [V((max(0, p.x - dx), p.y if y0 is None else clamp(p.y, y0, y1), p.z + dz)) for p in line]

# ---------- export
def lid(m, half):
    """Invisible skin over the cockpit opening. The game draws it into depth only, so lake water never shows inside the boat."""
    m.add('lid', floor(half, 4, 0, 'plast', '#000000'))
class Model:
    def __init__(s): s.nodes = {}; s.piv = {}; s.tilt = {}; s.empties = []; s.parent = {}
    def add(s, node, *parts, pivot=None, tilt=None):
        s.nodes.setdefault(node, []).extend(flat(parts))
        if pivot is not None: s.piv[node] = V(pivot)
        if tilt is not None: s.tilt[node] = tilt  # degrees about x: the node's own z is then the part's axle
        return s
    def skin_big(s, area, node='base', only=('gel', 'tint')):
        """Marks every large painted part as outer skin, for boats that are more than one hull."""
        for p in s.nodes[node]:
            if not p.skin and sum(f.calc_area() for f in p.bm.faces if SURF[f.material_index] in only) > area: p.skin = 'hull'
    def empty(s, name, at, yaw=0, pitch=0, extras=None): s.empties.append((name, V(at), yaw, pitch, extras or {})); return s
    def export(s, path, ao_dist=.55, rays=28, seed=1):
        rnd = random.Random(seed); obs = {}
        for name, parts in s.nodes.items():
            bm = bmesh.new(); P(bm)
            for p in parts:
                if p.skin:
                    to = {'gel': 'hull', 'tint': 'hullt', 'flake': 'hullf', 'rust': 'hullr'} if p.skin == 'hull' else {'gel': 'ink', 'tint': 'inkt'}
                    if p.skin == 'hull' and getattr(s, 'skin_only', None): to = {k: v for k, v in to.items() if k in s.skin_only}
                    for f in p.bm.faces: f.material_index = SURF.index(to.get(SURF[f.material_index], SURF[f.material_index]))
                merge_into(bm, p)
            bmesh.ops.triangulate(bm, faces=bm.faces, quad_method='BEAUTY'); me = bpy.data.meshes.new(name); bm.to_mesh(me); bm.free()
            for x in SURF: me.materials.append(bpy.data.materials.get(x) or bpy.data.materials.new(x))
            o = bpy.data.objects.new(name, me); bpy.context.scene.collection.objects.link(o); w = o.modifiers.new('w', 'WEIGHTED_NORMAL'); w.keep_sharp = True; w.weight = 60; w.mode = 'FACE_AREA_WITH_ANGLE'; obs[name] = o
        dg = bpy.context.evaluated_depsgraph_get(); dg.update(); data = {}; allv, allf = [], []
        for name, o in obs.items():
            me = o.evaluated_get(dg).to_mesh(); n = len(me.loops); co = np.empty(len(me.vertices) * 3, 'f'); me.vertices.foreach_get('co', co); co = co.reshape(-1, 3)
            vi = np.empty(n, 'i'); me.loops.foreach_get('vertex_index', vi); nr = np.empty(n * 3, 'f'); me.corner_normals.foreach_get('vector', nr); nr = nr.reshape(-1, 3)
            uv = np.empty(n * 2, 'f'); me.uv_layers[0].data.foreach_get('uv', uv); uv = uv.reshape(-1, 2); cl = np.empty(n * 4, 'f'); me.color_attributes['c'].data.foreach_get('color', cl); cl = cl.reshape(-1, 4).copy()
            mi = np.empty(len(me.polygons), 'i'); me.polygons.foreach_get('material_index', mi); data[name] = [co[vi], nr, uv, cl, mi]
            if not name.startswith('up_') or name.endswith('_ao'): k = len(allv); allv += [tuple(x) for x in co]; allf += [tuple(k + int(i) for i in vi[j * 3:j * 3 + 3]) for j in range(len(mi)) if SURF[mi[j]] not in ('glass', 'lens')]
        bvh = BVHTree.FromPolygons(allv, allf); dirs = []
        for i in range(rays): z = ((i + .5) / rays) ** .5; a = i * 2.399963; r = (1 - z * z) ** .5; dirs.append((r * cos(a), r * sin(a), z))
        cache = {}
        def ao(p, nn):
            k = (round(p[0], 3), round(p[1], 3), round(p[2], 3), round(nn[0], 1), round(nn[1], 1), round(nn[2], 1))
            if k in cache: return cache[k]
            q = V(nn).normalized(); a = q.orthogonal().normalized(); b = q.cross(a); o = V(p) + q * .006; h = 0
            for x, y, z in dirs:
                t = bvh.ray_cast(o, a * x + b * y + q * z, ao_dist)
                if t[0] is not None: h += 1 - (t[3] / ao_dist) ** .7 * .9
            cache[k] = v = max(.04, 1 - h / rays); return v
        J = {'asset': {'version': '2.0', 'generator': 'towmasters kit'}, 'scene': 0, 'scenes': [{'nodes': []}], 'nodes': [], 'meshes': [], 'accessors': [], 'bufferViews': [], 'materials': [], 'buffers': []}; B = bytearray(); mats = {}; tot = 0; report = {}
        def acc(arr, typ, ct, target, mm=False, norm=False):
            while len(B) % 4: B.append(0)
            b = arr.tobytes(); J['bufferViews'].append({'buffer': 0, 'byteOffset': len(B), 'byteLength': len(b), 'target': target}); B.extend(b)
            a = {'bufferView': len(J['bufferViews']) - 1, 'componentType': ct, 'count': len(arr) if typ != 'SCALAR' else arr.size, 'type': typ}
            if mm: a['min'] = [float(x) for x in arr.min(0)]; a['max'] = [float(x) for x in arr.max(0)]
            if norm: a['normalized'] = True
            J['accessors'].append(a); return len(J['accessors']) - 1
        for name, (co, nr, uv, cl, mi) in data.items():
            for i in range(len(co)): cl[i, 3] = (round(ao(co[i], nr[i]) * 127) * 2 + (abs(cl[i, 3] - DECAL) < .1)) / 255  # last bit: laid on another surface
            pv = s.piv.get(name, V()); prims = []; tl = math.radians(s.tilt.get(name, 0)); RT = np.array(Matrix.Rotation(tl, 3, 'X'), 'f')
            for m in np.unique(mi):
                idx = np.nonzero(np.repeat(mi == m, 3))[0]; c = (co[idx] - np.array(pv, 'f')) @ RT; nq = nr[idx] @ RT; r = np.concatenate([np.round(np.stack([c[:, 0], c[:, 2], -c[:, 1]], 1), 5), np.round(np.stack([nq[:, 0], nq[:, 2], -nq[:, 1]], 1), 2), np.round(uv[idx], 4), np.round(np.clip(cl[idx], 0, 1), 4)], 1).astype('f') + 0.
                u, inv = np.unique(r, axis=0, return_inverse=True); inv = inv.reshape(-1); sn = SURF[m]; tot += len(idx) // 3; report[sn] = report.get(sn, 0) + len(idx) // 3
                if sn not in mats: mats[sn] = len(J['materials']); J['materials'].append({'name': sn})
                nn = u[:, 3:6]; nn = nn / np.maximum(1e-6, np.linalg.norm(nn, axis=1, keepdims=True))
                cu = np.round(np.concatenate([np.sqrt(u[:, 8:11]), u[:, 11:12]], 1) * 255).astype('u1')  # colour stored as sqrt, decoded in the shader
                prims.append({'attributes': {'POSITION': acc(u[:, :3], 'VEC3', 5126, 34962, True), 'NORMAL': acc(nn.astype('f'), 'VEC3', 5126, 34962), 'TEXCOORD_0': acc(u[:, 6:8], 'VEC2', 5126, 34962), 'COLOR_0': acc(cu, 'VEC4', 5121, 34962, False, True)}, 'indices': acc(inv.astype('u4'), 'SCALAR', 5125, 34963), 'material': mats[sn]})
            J['meshes'].append({'name': name, 'primitives': prims}); J['nodes'].append({'name': name, 'mesh': len(J['meshes']) - 1, 'translation': [pv.x, pv.z, -pv.y], 'rotation': [sin(tl / 2), 0, 0, cos(tl / 2)]})
        for name, at, yaw, pitch, ex in s.empties:
            q = Matrix.Rotation(math.radians(yaw), 4, 'Y') @ Matrix.Rotation(math.radians(pitch), 4, 'X'); q = q.to_quaternion(); J['nodes'].append({'name': name, 'translation': [at.x, at.z, -at.y], 'rotation': [q.x, q.y, q.z, q.w], 'extras': ex})
        J['scenes'][0]['nodes'] = list(range(len(J['nodes']))); J['buffers'] = [{'byteLength': len(B)}]
        js = json.dumps(J, separators=(',', ':')).encode(); js += b' ' * (-len(js) % 4); B += b'\0' * (-len(B) % 4)
        out = os.path.join(ROOT, 'public/models', path); raw = struct.pack('<III', 0x46546c67, 2, 28 + len(js) + len(B)) + struct.pack('<II', len(js), 0x4e4f534a) + js + struct.pack('<II', len(B), 0x4e4942) + bytes(B)
        os.makedirs(os.path.join(ROOT, '.scratch/raw', os.path.dirname(path)), exist_ok=True); raw_path = os.path.join(ROOT, '.scratch/raw', path); open(raw_path, 'wb').write(raw)
        print('EXPORT', path, 'tris', tot, report, f'{len(raw) / 1e6:.2f} MB')
        # smaller file for the web
        import subprocess; subprocess.run(['node', os.path.join(ROOT, 'tools/pack-glb.ts'), raw_path, out], check=True)

def reset(): bpy.ops.wm.read_factory_settings(use_empty=True)
