# Modelling kit for the props: bevelled primitives with real-size UVs, vertex tint, baked occlusion and edge wear, two LODs,
# and a small packed file per map. Author space: x right, y forward, z up. The game gets (x, z, -y).
import bpy, bmesh, numpy as np, json, math, os, struct, random
from mathutils import Matrix, Vector, noise, Euler
from mathutils.bvhtree import BVHTree
OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '../../../public/models/props')
LAYERS = ['plain', 'wood', 'bark', 'rock', 'lichen', 'paintrust', 'rust', 'steel', 'stone', 'snow', 'sand', 'redrock', 'barnacle', 'tread', 'wreck']
R = random.Random(1)
pi = math.pi
def T(x=0, y=0, z=0): return Matrix.Translation((x, y, z))
def Rot(x=0, y=0, z=0): return Euler((x, y, z)).to_matrix().to_4x4()
def S(x, y=None, z=None): return Matrix.Diagonal((x, x if y is None else y, x if z is None else z, 1))
def n3(p, f=1.0, seed=0.0): return noise.noise(Vector((p[0] * f + seed, p[1] * f - seed * 1.7, p[2] * f + seed * .6)))
def fbm(p, f=1.0, oct=4, seed=0.0): return noise.fractal(Vector((p[0] * f + seed, p[1] * f - seed * 1.7, p[2] * f + seed * .6)), 1.0, 2.0, oct)
def between(a, b):  # matrix taking +z of length |b-a| from a to b
    a, b = Vector(a), Vector(b); d = b - a
    return Matrix.Translation(a) @ d.to_track_quat('Z', 'Y').to_matrix().to_4x4(), d.length

# ---- primitives return a bmesh; loops may carry their own uv (in metres), otherwise it is box projected
def _bevel(bm, w, seg, angle=.6):
    if w <= 0: return bm
    ed = [e for e in bm.edges if len(e.link_faces) == 2 and e.calc_face_angle(0) > angle]
    bmesh.ops.bevel(bm, geom=ed, offset=w, segments=seg, profile=.6, affect='EDGES', clamp_overlap=True); return bm
def box(sx, sy, sz, b=.012, seg=2):
    bm = bmesh.new(); bmesh.ops.create_cube(bm, size=1); bmesh.ops.scale(bm, vec=(sx, sy, sz), verts=bm.verts)
    for i, l in enumerate((sx, sy, sz)):  # big faces need inner points for the baked occlusion
        if l > .9: bmesh.ops.subdivide_edges(bm, edges=[e for e in bm.edges if abs(e.verts[0].co[i] - e.verts[1].co[i]) > l * .9], cuts=min(6, int(l / .45)), use_grid_fill=True)
    return _bevel(bm, min(b, min(sx, sy, sz) * .45), seg)
def plank(w, l, t, warp=.01, cuts=5, seed=None, b=.008):
    """Board along y, worn: slightly twisted, uneven ends."""
    s = R.random() * 99 if seed is None else seed
    bm = bmesh.new(); bmesh.ops.create_cube(bm, size=1); bmesh.ops.scale(bm, vec=(w, l, t), verts=bm.verts)
    bmesh.ops.subdivide_edges(bm, edges=[e for e in bm.edges if abs(e.verts[0].co.y - e.verts[1].co.y) > l * .5], cuts=cuts); _bevel(bm, b, 1)
    for v in bm.verts:
        c = v.co; c.z += n3((c.x * 2, c.y * .8, 0), 1, s) * warp * 1.6; c.x += n3((0, c.y * 1.1, 3), 1, s) * warp
        if abs(c.y) > l * .49: c.y += n3((c.x * 9, c.z * 9, 1), 1, s) * .03
    return bm
def cyl(r, h, seg=24, b=.01, r1=None, bseg=2, z0=0):
    bm = bmesh.new(); bmesh.ops.create_cone(bm, cap_ends=True, segments=seg, radius1=r, radius2=r if r1 is None else r1, depth=h); bmesh.ops.translate(bm, vec=(0, 0, h / 2 + z0), verts=bm.verts)
    rim = [e for e in bm.edges if len(e.link_faces) == 2 and abs(e.verts[0].co.z - e.verts[1].co.z) < 1e-5]
    if h > .6: bmesh.ops.subdivide_edges(bm, edges=[e for e in bm.edges if abs(e.verts[0].co.z - e.verts[1].co.z) > h * .5], cuts=int(h / .4))
    if b: bmesh.ops.bevel(bm, geom=rim, offset=min(b, h * .4), segments=bseg, profile=.6, affect='EDGES', clamp_overlap=True)
    return bm
def _strip(rows, closed_u, uvs, cap0=False, cap1=False):
    bm = bmesh.new(); uv = bm.loops.layers.uv.new('uv'); g = [[bm.verts.new(p) for p in row] for row in rows]
    n = len(rows[0]); m = n if closed_u else n - 1
    for j in range(len(rows) - 1):
        for i in range(m):
            k = (i + 1) % n; q = (g[j][i], g[j][k], g[j + 1][k], g[j + 1][i])
            if len(set(q)) < 4: continue
            f = bm.faces.new(q)
            for l, (a, b) in zip(f.loops, ((j, i), (j, i + 1), (j + 1, i + 1), (j + 1, i))): l[uv].uv = uvs(b, a)
    for flag, row, rev in ((cap0, 0, True), (cap1, -1, False)):
        if flag:
            c = bm.verts.new(sum((v.co for v in g[row]), Vector()) / n); r = max((v.co - c.co).length for v in g[row])
            for i in range(m):
                k = (i + 1) % n; f = bm.faces.new((g[row][k], g[row][i], c) if rev else (g[row][i], g[row][k], c))
                for l in f.loops:
                    d = l.vert.co - c.co; ax = sorted(range(3), key=lambda q: -abs(d[q]))
                    w = 0 if l.vert is c else 1; a = 2 * pi * (i + (0 if l.vert is g[row][i] else 1)) / n; l[uv].uv = (math.cos(a) * r * w + 7.3, math.sin(a) * r * w + 3.1)
    return bm
def split(P, step=.4):
    """Long straight runs get extra rings, so occlusion baked at the ends does not smear along the whole length."""
    o = [P[0]]
    for a, b in zip(P, P[1:]):
        k = max(1, math.ceil((b - a).length / step)); o += [a.lerp(b, i / k) for i in range(1, k + 1)]
    return o
def tube(pts, r, seg=10, cap=True, bump=0, bf=3.0, seed=None, vscale=1, twist=0):
    """Round tube along points; r is a number or a function of 0..1."""
    s = R.random() * 99 if seed is None else seed; P = split([Vector(p) for p in pts]); n = len(P); rf = r if callable(r) else (lambda t: r)
    L = [0]; [L.append(L[-1] + (P[i + 1] - P[i]).length) for i in range(n - 1)]
    t0 = (P[1] - P[0]).normalized(); up = Vector((0, 0, 1)) if abs(t0.z) < .9 else Vector((0, 1, 0)); x = t0.cross(up).normalized(); rows = []
    for i in range(n):
        t = (P[min(i + 1, n - 1)] - P[max(i - 1, 0)]).normalized(); x = (x - t * x.dot(t)).normalized(); y = t.cross(x); row = []
        for k in range(seg):
            a = 2 * pi * k / seg + twist * L[i]; d = x * math.cos(a) + y * math.sin(a); rr = rf(L[i] / max(L[-1], 1e-6))
            if bump: rr *= 1 + bump * fbm(P[i] + d * rr, bf, 3, s)
            row.append(P[i] + d * rr)
        rows.append(row)
    R0 = max(rf(.5), .02); circ = 2 * pi * R0
    return _strip(rows, True, lambda i, j: (i / seg * circ, L[j] * vscale), cap, cap)
def rope(pts, r=.022, seg=6, pitch=5):
    """Laid rope: a lobed tube that twists."""
    P = [Vector(p) for p in pts]; n = len(P); L = 0; rows = []; Ls = []
    t0 = (P[1] - P[0]).normalized(); up = Vector((0, 0, 1)) if abs(t0.z) < .9 else Vector((0, 1, 0)); x = t0.cross(up).normalized()
    for i in range(n):
        if i: L += (P[i] - P[i - 1]).length
        t = (P[min(i + 1, n - 1)] - P[max(i - 1, 0)]).normalized(); x = (x - t * x.dot(t)).normalized(); y = t.cross(x); Ls.append(L)
        rows.append([P[i] + (x * math.cos(a) + y * math.sin(a)) * r * (1.12 if k % 2 else .86) for k in range(seg) for a in [2 * pi * k / seg + L * pitch / r * .05]])
    return _strip(rows, True, lambda i, j: (i * .02, Ls[j]), True, True)
def curve(a, b, n=10, sag=0, side=0):
    a, b = Vector(a), Vector(b); return [a.lerp(b, i / n) + Vector((side * math.sin(pi * i / n), 0, -sag * 4 * (i / n) * (1 - i / n))) for i in range(n + 1)]
def ring(r, z=0, n=16, wob=0, x=0, y=0): return [(x + math.cos(a) * r * (1 + wob * n3((math.cos(a), math.sin(a), z), 1.5)), y + math.sin(a) * r * (1 + wob * n3((math.sin(a), math.cos(a), z), 1.5)), z) for i in range(n + 1) for a in [2 * pi * i / n]]
def lathe(prof, seg=32, cap=False, wob=0, seed=0):
    rows = [[(math.cos(2 * pi * k / seg) * r * (1 + wob * fbm((math.cos(2 * pi * k / seg), math.sin(2 * pi * k / seg), z), 2, 3, seed)), math.sin(2 * pi * k / seg) * r * (1 + wob * fbm((math.cos(2 * pi * k / seg), math.sin(2 * pi * k / seg), z), 2, 3, seed)), z) for k in range(seg)] for r, z in prof]
    L = [0]; [L.append(L[-1] + math.dist(prof[i], prof[i + 1])) for i in range(len(prof) - 1)]; rm = max(p[0] for p in prof)
    return _strip(rows, True, lambda i, j: (i / seg * 2 * pi * rm, L[j]), cap, cap)
def smooth_profile(p, n=6):
    """Catmull-Rom through (r, z) points."""
    o = []; q = [p[0]] + list(p) + [p[-1]]
    for i in range(1, len(q) - 2):
        a, b, c, d = map(Vector, (q[i - 1], q[i], q[i + 1], q[i + 2]))
        for k in range(n):
            t = k / n; v = .5 * ((2 * b) + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t ** 3); o.append((max(v.x, 0), v.y))
    return o + [p[-1]]
def surf(fn, nu, nv, closed=False, uv=None, thick=0):
    """Grid surface fn(u, v) -> point, u and v in 0..1."""
    rows = [[fn(i / nu, j / nv) for i in range(nu if closed else nu + 1)] for j in range(nv + 1)]
    lu = sum(math.dist(rows[nv // 2][i], rows[nv // 2][i + 1]) for i in range(len(rows[0]) - 1)); lv = sum(math.dist(rows[j][0], rows[j + 1][0]) for j in range(nv))
    bm = _strip(rows, closed, uv or (lambda i, j: (i / nu * lu, j / nv * lv)))
    if closed: bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    if thick: bmesh.ops.recalc_face_normals(bm, faces=bm.faces); bmesh.ops.solidify(bm, geom=bm.faces[:] + bm.edges[:] + bm.verts[:], thickness=thick)
    return bm
def prism(poly, d, b=.01, seg=2):
    """Polygon in the yz plane pushed along x, centred."""
    bm = bmesh.new(); f = bm.faces.new([bm.verts.new((-d / 2, y, z)) for y, z in poly]); r = bmesh.ops.extrude_face_region(bm, geom=[f])
    bmesh.ops.translate(bm, vec=(d, 0, 0), verts=[g for g in r['geom'] if isinstance(g, bmesh.types.BMVert)]); bmesh.ops.recalc_face_normals(bm, faces=bm.faces); return _bevel(bm, b, seg)
def ball(r, seg=24, rings=16):
    bm = bmesh.new(); bmesh.ops.create_uvsphere(bm, u_segments=seg, v_segments=rings, radius=r); return bm
def torus(R0, r, seg=28, ring_=10): return _strip([[((R0 + r * math.cos(b)) * math.cos(a), (R0 + r * math.cos(b)) * math.sin(a), r * math.sin(b)) for b in [2 * pi * k / ring_ for k in range(ring_)]] for a in [2 * pi * j / seg for j in range(seg + 1)]], True, lambda i, j: (i / ring_ * 2 * pi * r, j / seg * 2 * pi * R0))
def rock(seed, sx, sy, sz, sub=4, planes=16, cut=.78, rough=.12, f=1.6, flat_top=None):
    """Broken stone: a ball sliced by random planes, then weathered."""
    rr = random.Random(seed); bm = bmesh.new(); bmesh.ops.create_icosphere(bm, subdivisions=sub, radius=1)
    pl = [(Vector((rr.gauss(0, 1), rr.gauss(0, 1), rr.gauss(0, .8))).normalized(), cut + rr.random() * .2) for _ in range(planes)]
    if flat_top is not None: pl.append((Vector((rr.uniform(-.12, .12), rr.uniform(-.12, .12), 1)).normalized(), flat_top))
    for v in bm.verts:
        p = v.co
        for _ in range(2):
            for n, d in pl:
                e = p.dot(n) - d
                if e > 0: p -= n * e * .96
        q = p.normalized(); p += q * (fbm(p, f, 5, seed * 3.1) * rough - abs(fbm(p, f * 2.2, 3, seed)) * rough * .5)
        v.co = Vector((p.x * sx, p.y * sy, p.z * sz))
    return bm
def bolt(r=.022, h=.014): return cyl(r, h, 6, .004, bseg=1)
def rivets(m, pts, r=.012, **k):
    for p in pts: m.add(ball(r, 6, 4), at=p, **k)

class Model:
    def __init__(s, name): s.name = name; s.bm = bmesh.new(); s.uv = s.bm.loops.layers.uv.new('uv'); s.col = s.bm.verts.layers.float_color.new('col'); s.mat = s.bm.verts.layers.float_color.new('mat'); s.trip = False
    def add(s, bm, layer='plain', tint=(.5, .5, .5), at=None, rot=None, m=None, emis=0.0, rough=1.0, jit=.1, paint=None, wear=1.0, free=True):
        """paint(co) -> (tint, layer?) overrides per vertex, in model space."""
        M = m if m is not None else (T(*at) if at else Matrix()) @ (Rot(*rot) if rot else Matrix())
        src = bm.loops.layers.uv.active; k = 1 + R.uniform(-jit, jit); off = Vector((R.random() * 9, R.random() * 9)); bm.normal_update(); vm = {}
        flip = M.determinant() < 0
        for v in bm.verts:
            n = s.bm.verts.new(M @ v.co); c, ly = tint, layer
            if paint:
                o = paint(n.co); c = o[0] or tint; ly = o[1] if len(o) > 1 and o[1] else layer
            n[s.col] = (min(c[0] * k, 1), min(c[1] * k, 1), min(c[2] * k, 1), 1); n[s.mat] = (LAYERS.index(ly), emis, wear, rough); vm[v] = n
        for f in bm.faces:
            vs = [vm[v] for v in f.verts]
            try: nf = s.bm.faces.new(vs[::-1] if flip else vs)
            except ValueError: continue
            nf.smooth = True; ls = list(f.loops)[::-1] if flip else list(f.loops); a = max(range(3), key=lambda i: abs(f.normal[i]))
            ext = [i for i in range(3) if i != a]
            for l, o in zip(nf.loops, ls):
                if src: l[s.uv].uv = o[src].uv + off
                else:
                    c = o.vert.co; l[s.uv].uv = Vector((c[ext[0]], c[ext[1]])) + off
        if free: bm.free()
        return s
    def join(s, o, m=Matrix()):
        """Copies another model in."""
        vm = {}; fl = m.determinant() < 0
        for v in o.bm.verts: n = s.bm.verts.new(m @ v.co); n[s.col] = v[o.col]; n[s.mat] = v[o.mat]; vm[v] = n
        for f in o.bm.faces:
            vs = [vm[v] for v in f.verts]; nf = s.bm.faces.new(vs[::-1] if fl else vs); nf.smooth = True
            for l, q in zip(nf.loops, list(f.loops)[::-1] if fl else f.loops): l[s.uv].uv = q[o.uv].uv
        return s
    def warp(s, fn):
        for v in s.bm.verts: v.co = fn(v.co)
        return s

HEMI = [(math.cos(a) * math.sqrt(1 - z * z), math.sin(a) * math.sqrt(1 - z * z), z) for i in range(40) for z in [(i + .5) / 40] for a in [i * 2.399963]]
def _arrays(me, bvh, sharp, dist):
    """Unique vertices with occlusion and wear."""
    me.calc_loop_triangles(); nl = len(me.loops); vi = np.empty(nl, np.int32); me.loops.foreach_get('vertex_index', vi)
    pos = np.empty(len(me.vertices) * 3, np.float32); me.vertices.foreach_get('co', pos); pos = pos.reshape(-1, 3)
    nrm = np.empty(nl * 3, np.float32); me.corner_normals.foreach_get('vector', nrm); nrm = nrm.reshape(-1, 3)
    uv = np.empty(nl * 2, np.float32); me.uv_layers[0].uv.foreach_get('vector', uv); uv = uv.reshape(-1, 2)
    col = np.empty(len(me.vertices) * 4, np.float32); me.attributes['col'].data.foreach_get('color', col); col = col.reshape(-1, 4)
    mat = np.empty(len(me.vertices) * 4, np.float32); me.attributes['mat'].data.foreach_get('color', mat); mat = mat.reshape(-1, 4)
    tri = np.empty(len(me.loop_triangles) * 3, np.int32); me.loop_triangles.foreach_get('loops', tri)
    # convexity: how far neighbours sit below the tangent plane
    ed = np.empty(len(me.edges) * 2, np.int32); me.edges.foreach_get('vertices', ed); ed = ed.reshape(-1, 2); vn = np.empty(len(me.vertices) * 3, np.float32); me.vertex_normals.foreach_get('vector', vn); vn = vn.reshape(-1, 3)
    d = pos[ed[:, 1]] - pos[ed[:, 0]]; ln = np.linalg.norm(d, axis=1, keepdims=True) + 1e-6; d /= ln; cv = np.zeros(len(pos)); cn = np.zeros(len(pos))
    np.add.at(cv, ed[:, 0], -(d * vn[ed[:, 0]]).sum(1)); np.add.at(cv, ed[:, 1], (d * vn[ed[:, 1]]).sum(1)); np.add.at(cn, ed[:, 0], 1); np.add.at(cn, ed[:, 1], 1)
    wear = np.clip(cv / np.maximum(cn, 1) * 3, 0, 1) * mat[:, 2]
    key = np.concatenate([vi[:, None].astype(np.int64), np.round(nrm * 60).astype(np.int64), np.round(uv * 512).astype(np.int64)], 1)
    _, first, inv = np.unique(key, axis=0, return_index=True, return_inverse=True); inv = inv.reshape(-1); idx = inv[tri]
    P, N = pos[vi[first]], nrm[first]; ao = np.ones(len(P), np.float32)
    for i in range(len(P)):
        n = Vector(N[i]).normalized() if N[i].any() else Vector((0, 0, 1)); q = n.to_track_quat('Z', 'Y'); o = Vector(P[i]) + n * .006; hit = 0.0
        for h in HEMI:
            l = bvh.ray_cast(o, q @ Vector(h), dist)[3]
            if l is not None: hit += 1 - (l / dist) ** .7
        ao[i] = max(0, 1 - hit / len(HEMI) * 1.15)
    w = vi[first]; return P, N, uv[first], np.concatenate([col[w, :3], ao[:, None]], 1), np.stack([mat[w, 0], mat[w, 1], wear[w], mat[w, 3]], 1), idx
def reorder(idx, nv):
    """Renumber vertices in first-use order, good for the vertex cache."""
    seen = {}; out = np.empty(len(idx), np.int64); order = []
    for i, v in enumerate(idx.tolist()):
        k = seen.get(v)
        if k is None: k = seen[v] = len(order); order.append(v)
        out[i] = k
    return out, np.array(order)
class Pack:
    def __init__(s, file): s.file = file; s.head = []; s.blob = b''
    def put(s, b): o = len(s.blob); s.blob += b + b'\0' * (-len(b) % 4); return o
    def add(s, m, lods=(1, .22), sharp=.7, ao=1.2, tri=False, uvscale=1.0):
        base = bpy.data.meshes.new(m.name); bmesh.ops.triangulate(m.bm, faces=[f for f in m.bm.faces if len(f.verts) > 4]); m.bm.normal_update(); m.bm.to_mesh(base)
        bvh = BVHTree.FromBMesh(m.bm); lod = []
        for li, ratio in enumerate(lods):
            ob = bpy.data.objects.new('o', base.copy()); bpy.context.collection.objects.link(ob); ob.data.shade_smooth(); ob.data.set_sharp_from_angle(angle=sharp if li == 0 else 1.1)
            if ratio < 1: d = ob.modifiers.new('d', 'DECIMATE'); d.ratio = ratio
            w = ob.modifiers.new('w', 'WEIGHTED_NORMAL'); w.keep_sharp = True; w.weight = 60
            ev = ob.evaluated_get(bpy.context.evaluated_depsgraph_get()); me = ev.to_mesh(); own = bvh if ratio >= 1 else BVHTree.FromPolygons([v.co.copy() for v in me.vertices], [tuple(p.vertices) for p in me.polygons]); P, N, U, C, A, I = _arrays(me, own, sharp, ao); ev.to_mesh_clear(); bpy.data.objects.remove(ob)
            I, order = reorder(I, len(P)); P, N, U, C, A = (a[order] for a in (P, N, U, C, A))
            P = P[:, [0, 2, 1]] * [1, 1, -1]; N = N[:, [0, 2, 1]] * [1, 1, -1]; lo, hi = P.min(0), P.max(0); ext = np.maximum(hi - lo, 1e-5)
            U = U - np.floor(U.min(0)); um = max(float(U.max()), 1e-5)
            A2 = np.stack([A[:, 0], np.clip(A[:, 1], 0, 1) * 255, A[:, 2] * 255, np.clip(A[:, 3] * .5, 0, 1) * 255], 1)
            lod.append(dict(nv=len(P), ni=len(I), lo=[round(float(x), 5) for x in lo], ext=[round(float(x), 5) for x in ext], um=um,
                p=s.put(np.round((P - lo) / ext * 65535).astype('<u2').tobytes()), n=s.put(np.round(N * 127).astype('i1').tobytes()), u=s.put(np.round(U / um * 65535).astype('<u2').tobytes()),
                c=s.put(np.round(np.sqrt(np.clip(C[:, :3], 0, 1)) * 255).astype('u1').tobytes()), o=s.put(np.round(C[:, 3] * 255).astype('u1').tobytes()), a=s.put(np.round(A2).astype('u1').tobytes()),
                i=s.put(I.astype('<u4' if len(P) > 65535 else '<u2').tobytes())))
        used = sorted({int(v[m.mat][0] + .5) for v in m.bm.verts})
        s.head.append(dict(name=m.name, tri=tri, layers=[LAYERS[i] for i in used], lod=lod)); bpy.data.meshes.remove(base); m.bm.free()
        zs = s.head[-1]['lod'][0]; print('MODEL %-16s tris %6d / %5d  verts %6d  x %.2f..%.2f  up %.2f..%.2f  fwd %.2f..%.2f' % (m.name, zs['ni'] // 3, lod[-1]['ni'] // 3, zs['nv'], zs['lo'][0], zs['lo'][0] + zs['ext'][0], zs['lo'][1], zs['lo'][1] + zs['ext'][1], -zs['lo'][2] - zs['ext'][2], -zs['lo'][2]), flush=True)
    def save(s):
        h = json.dumps(s.head, separators=(',', ':')).encode(); h += b' ' * (-len(h) % 4); os.makedirs(OUT, exist_ok=True)
        with open(os.path.join(OUT, s.file), 'wb') as f: f.write(struct.pack('<4sI', b'TMP1', len(h)) + h + s.blob)
        print('now run: node tools/pack-props.ts'); print('SAVED', s.file, round((len(s.blob) + len(h)) / 1e6, 2), 'MB', flush=True)
