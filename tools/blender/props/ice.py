# Glacier ice: broken facets at three sizes, layers of old snow, dirt lines, blue where it is fresh. Shared by the calving wall, bergs and floes.
from common import *
WEATHER, PALE, BLUE, DEEP, DIRT, SNOWC = (.66, .76, .84), (.80, .87, .92), (.24, .52, .76), (.04, .22, .52), (.30, .31, .32), (.88, .91, .95)
def sm(a, b, x): t = min(max((x - a) / (b - a), 0), 1); return t * t * (3 - 2 * t)
def h2(i, j, s=0): x = math.sin(i * 127.1 + j * 311.7 + s * 74.7) * 43758.5453; return x - math.floor(x)
def mix(a, b, k): return tuple(p * (1 - k) + q * k for p, q in zip(a, b))
def cells(a, b, seed=0):
    """Jittered cells: (distance to the border, cell i, cell j, offset from the middle a, b)."""
    ia, ib = math.floor(a), math.floor(b); best = [9, 0, 0, 0, 0]; second = 9
    for i in range(ia - 1, ia + 2):
        for j in range(ib - 1, ib + 2):
            da, db = a - i - .15 - .7 * h2(i, j, seed), b - j - .15 - .7 * h2(i, j, seed + 5); d = math.hypot(da, db)
            if d < best[0]: second = best[0]; best = [d, i, j, da, db]
            elif d < second: second = d
    return (second - best[0], *best[1:])
def scallop(a, b, seed=0, var=.5, tilt=.5):
    """Shell-shaped breaks: 0 on the sharp ridges between them, up to about 1 in their hollows. No steps, only creases."""
    ia, ib = math.floor(a), math.floor(b); best = 9
    for i in range(ia - 2, ia + 3):
        for j in range(ib - 2, ib + 3):
            da, db = a - i - .1 - .8 * h2(i, j, seed), b - j - .1 - .8 * h2(i, j, seed + 5); best = min(best, da * da + db * db + var * h2(i, j, seed + 7) + tilt * (da * (h2(i, j, seed + 8) - .5) + db * (h2(i, j, seed + 9) - .5)))
    return 1 - best
def layers(p, seed=0):
    """Old snow layers: (-1..1 light or dark, 0..1 dirt). They lie tilted and wavy, thicker below."""
    l = p[2] + .1 * p[1] - .06 * p[0] + 1.3 * fbm(p, .06, 3, seed + 2); a = noise.noise(Vector((l * .85, seed, 3))) + .6 * noise.noise(Vector((l * 2.1, 5, seed))); d = noise.noise(Vector((l * .42 + 11, 1.7, seed)))
    return max(-1, min(1, a * 1.7)), sm(.34, .5, d) * (.55 + .45 * noise.noise(Vector((p[0] * .3, p[1] * .3, p[2] * .3))))
def ice_colour(p, fresh, depth=0, seed=0):
    """fresh 0 = weathered outside, 1 = just broken; depth 0..1 = down in a crack."""
    a, d = layers(p, seed); g = .5 + .5 * fbm(p, .22, 3, seed + 9); c = mix(WEATHER, PALE, g); c = mix(c, BLUE, (.12 + .3 * max(0, -a)) * (1 - fresh)); f = mix(BLUE, DEEP, .35 + .4 * max(0, a) + .25 * g); f = mix(f, PALE, .55 * max(0, -a) ** 1.5)
    c = mix(c, f, fresh); c = mix(c, DEEP, depth * .85); return mix(c, DIRT, d * (.55 - .2 * fresh))
def paint_ice(m, fn, snow=.5, snow_from=2, rough=(1.0, .45)):
    """fn(co) -> (fresh, depth). Snow settles on what looks up."""
    m.bm.normal_update()
    for v in m.bm.verts:
        fresh, depth = fn(v); c = ice_colour(v.co, fresh, depth); k = sm(0, .25, v.normal.z + .3 * fbm(v.co, .5, 3, 1) - snow) * (v.co.z > snow_from) * (1 - fresh * .6); v[m.col] = (*mix(c, SNOWC, k), 1); q = v[m.mat]; v[m.mat] = (LAYERS.index('snow'), 0, .5, (rough[0] * (1 - fresh) + rough[1] * fresh) * (1 - k) + 1.1 * k)

def f1(p, f, seed=0): return noise.voronoi(Vector((p[0] * f + seed * 3.7, p[1] * f - seed, p[2] * f + seed * 1.3)))[0][0]
def body(seed, sx, sy, zt, zb, sides=9, sub=5, bite=.16, old=.05):
    """Ice broken off a glacier: cut by planes, hollowed by shell-shaped breaks, undercut where the water licks, with tilted old waterlines."""
    r = random.Random(seed); pl = [(Vector((math.cos(a), math.sin(a), r.uniform(-.12, .5))).normalized(), r.uniform(.74, 1)) for k in range(sides) for a in [2 * pi * (k + r.uniform(-.3, .3)) / sides]]
    pl += [(Vector((r.uniform(-.55, .55), r.uniform(-.55, .55), 1)).normalized(), r.uniform(.72, .95)) for _ in range(3)] + [(Vector((0, 0, -1)), .9)]; tilt = Vector((r.uniform(-.25, .25), r.uniform(-.25, .25), 1))
    bm = bmesh.new(); bmesh.ops.create_icosphere(bm, subdivisions=sub, radius=1)
    for v in bm.verts:
        n = v.co.normalized(); k = min(d / max(n.dot(q), .001) for q, d in pl); p = n * min(k, 1.25); w = Vector((p.x * sx, p.y * sy, p.z * (zt if p.z > 0 else zb))); o = Vector((n.x, n.y, n.z * .4)).normalized()
        a = f1(w, .75, seed); b = f1(w, 1.9, seed + 4); w += o * (bite * (min(a, 1.1) ** 2 - .55) * 1.6 + bite * .34 * (min(b, 1.1) ** 2 - .4) + .035 * fbm(w, 2.2, 4, seed))
        g = w.dot(tilt); w -= o * old * (sm(.55, 1, math.sin(g * 5.2 + seed)) * sm(.35, .7, w.z)); u = math.exp(-((w.z - .1 - .06 * n3(w, 1.5, seed)) / .17) ** 2); w.x *= 1 - .1 * u; w.y *= 1 - .1 * u; v.co = w
    return bm
def look(m, seed, snow=.5, frm=.35, blue=.6):
    """Snow on top, bubbly white ice on old faces, clear blue on newly broken ones and in every hollow."""
    m.bm.normal_update(); fr = {}
    for v in m.bm.verts: c = v.co; h = f1(c, .75, seed); face = noise.cell(Vector((v.normal.x * 1.7 + 9, v.normal.y * 1.7 + seed, v.normal.z * 1.1))); fr[v] = min(1, max(0, blue * (.45 + .8 * face) + .35 * (.6 - h) + .5 * fbm(c, .8, 3, seed) + .45 * (1 - sm(0, .55, c.z)))) 
    paint_ice(m, lambda v: (fr[v], 0), snow, frm, (1.0, .42))

def block(seed, sx, sy, sz, lean=(0, 0), cuts=5, tip=.35):
    """A closed block with random slices taken off, narrower at the top, leaning."""
    r = random.Random(seed); bm = bmesh.new(); bmesh.ops.create_cube(bm, size=2)
    for v in bm.verts: k = 1 - tip * (v.co.z > 0); v.co = Vector((v.co.x * sx * k, v.co.y * sy * k, v.co.z * sz))
    for i in range(cuts):
        a = r.uniform(0, 2 * pi); n = Vector((math.cos(a), math.sin(a), r.uniform(-.15, .75))).normalized(); d = r.uniform(.68, .92) * (abs(n.x) * sx + abs(n.y) * sy + abs(n.z) * sz) * .8
        bmesh.ops.bisect_plane(bm, geom=bm.verts[:] + bm.edges[:] + bm.faces[:], dist=1e-5, plane_co=n * d, plane_no=n, clear_outer=True); ed = [e for e in bm.edges if e.is_boundary]
        if ed: bmesh.ops.holes_fill(bm, edges=ed, sides=0)
    for v in bm.verts: v.co.x += lean[0] * v.co.z; v.co.y += lean[1] * v.co.z
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces); return bm
def fuse(add, cut=(), voxel=.05):
    """Blocks melted into one skin, others carved out of it. add, cut: lists of (bmesh, matrix)."""
    def solid(parts):
        me = bpy.data.meshes.new('f'); bm = bmesh.new()
        for b, M in parts: t = bpy.data.meshes.new('t'); b.transform(M); b.to_mesh(t); bm.from_mesh(t); bpy.data.meshes.remove(t); b.free()
        bm.to_mesh(me); bm.free(); o = bpy.data.objects.new('f', me); bpy.context.collection.objects.link(o); r = o.modifiers.new('r', 'REMESH'); r.mode = 'VOXEL'; r.voxel_size = voxel; r.adaptivity = 0; return o
    o = solid(add); c = None
    if cut: c = solid(cut); b = o.modifiers.new('b', 'BOOLEAN'); b.operation = 'DIFFERENCE'; b.object = c; b.solver = 'EXACT'
    ev = o.evaluated_get(bpy.context.evaluated_depsgraph_get()); me = ev.to_mesh(); bm = bmesh.new(); bm.from_mesh(me); ev.to_mesh_clear(); [bpy.data.objects.remove(x) for x in (o, c) if x]; bm.normal_update(); return bm
def facing(n, seed): return abs(noise.cell(Vector((n.x * 1.3 + 7.7, n.y * 1.3 + seed, n.z * .9 + 2.3))))
def carve(bm, seed, flute=.09, scoop=.12, notch=.2, melt=.5):
    """Water and weather at work: flutes running down melted sides, shell-shaped scoops, chipped fracture faces, a notch with a ledge at the waterline."""
    new = []
    for v in bm.verts:
        c, n = v.co, v.normal; soft = 1 - sm(melt - .1, melt + .1, facing(n, seed)); side = 1 - sm(.5, .85, abs(n.z)); h = Vector((n.x, n.y, 0)); t = c.x * -n.y + c.y * n.x
        w = t * 3.1 + .5 * n3((c.x * .8, c.y * .8, c.z * .35), 1, seed); fl = (1 - abs(math.sin(w * pi / 2))) ** 1.6; a, b = f1(c, .95, seed), f1((c.x, c.y, c.z * 1.4), 3.0, seed + 3); d = soft * side * flute * (fl - .35)
        d += -scoop * max(0, .55 - a * a) * (.5 + .8 * soft) + (1 - soft) * (.07 * (b * b - .3) + .055 * fbm(c, 3.2, 5, seed)) + .02 * fbm(c, 7, 3, seed)
        u = math.exp(-((c.z - .16 - .05 * n3((c.x, c.y, 0), 1.2, seed)) / .15) ** 2); d -= notch * u; d += .07 * math.exp(-((c.z + .1) / .09) ** 2); new.append(c + (n * (1 - u) + (h.normalized() if h.length > .2 else n) * u) * d)
    for v, p in zip(bm.verts, new): v.co = p
    bm.normal_update()
def berg(m, seed, add, cut=(), voxel=.05, tris=13000, **k):
    bm = fuse(add, cut, voxel); carve(bm, seed, **k); me = bpy.data.meshes.new('b'); bm.to_mesh(me); n = sum(len(f.verts) - 2 for f in bm.faces); bm.free(); o = bpy.data.objects.new('b', me); bpy.context.collection.objects.link(o); d = o.modifiers.new('d', 'DECIMATE'); d.ratio = min(1, tris / n)
    ev = o.evaluated_get(bpy.context.evaluated_depsgraph_get()); q = ev.to_mesh(); bm = bmesh.new(); bm.from_mesh(q); ev.to_mesh_clear(); bpy.data.objects.remove(o); m.add(bm, 'snow', PALE, jit=0)
def berg_look(m, seed, snow=.5, frm=.4):
    """Bubbly white where it melted, hard blue where it broke, clear blue veins right through, snow on every ledge."""
    m.bm.normal_update()
    for v in m.bm.verts:
        c, n = v.co, v.normal; b = noise.voronoi(Vector((c.x * .55 + seed, c.y * .55, c.z * .3)))[0]; vein = 1 - sm(.0, .07, b[1] - b[0]); hol = sm(.5, .1, f1(c, .95, seed)); hard = sm(.5, .68, facing(n, seed)); fresh = min(1, .02 + .62 * hard + .6 * vein + .3 * hol + .22 * fbm(c, .9, 3, seed) + .6 * sm(.42, 0, c.z)); fresh = max(0, fresh)
        t = ice_colour(c, fresh, .6 * vein, seed); k = sm(0, .16, n.z + .32 * fbm(c, 1.6, 4, seed) - snow) * (c.z > frm); v[m.col] = (*mix(t, SNOWC, k), 1); v[m.mat] = (LAYERS.index('rock' if (hard > .5 or vein > .5) and k < .5 else 'snow'), 0, .6, (.95 - .5 * fresh) * (1 - k) + 1.15 * k)
