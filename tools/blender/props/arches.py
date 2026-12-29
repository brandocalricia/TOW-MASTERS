# The two rock arches over the river in Redrock: sandstone in beds, hard ledges hanging over washed-out ones, slabs split off along upright joints, boulders at the feet.
# blender --background --factory-startup --python tools/blender/props/arches.py     -> arches.bin (then tools/pack-props.ts). Coloured in the game by the canyon's own rock (landStructures.ts, stone), so only shape and shade count.
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from shipkit import *
from shipkit import _strip
def arch(name, seed, U=560, V=190, tris=17000, far=False):
    m = Machine(name + '_far' * far); r = random.Random(seed); beds = []; z = -40.0
    while z < 70: h = r.uniform(.9, 2.2) if r.random() < .6 else r.uniform(2.4, 5.2); beds.append((z, h, r.uniform(-1, 1))); z += h
    def bed(z):
        """How far the bed at height z stands out: sharp lower lip, rounded shoulder, deep notch in the soft ones."""
        b = next((b for b in beds if b[0] <= z < b[0] + b[1]), beds[-1]); t = (z - b[0]) / b[1]; k = b[2]; soft = k < -.35
        return (-1.5 + .5 * abs(2 * t - 1) ** 3 if soft else .75 * k) + (0 if soft else .35 * min(1, t * 9) * (1 - max(0, (t - .55) / .45) ** 2 * 1.4))
    rows = []
    for i in range(U + 1):
        t = i / U; a = pi * (t * 1.16 - .08); ca, sa = math.cos(a), math.sin(a); cx = ca * 41; cz = max(0, sa) ** .72 * 45 - 16 * (1 - min(1, min(t, 1 - t) / .06)); leg = abs(t - .5) ** 2.2 * 2 ** 2.2; w, h = 5.2 + leg * 12, 5 + leg * 7; q = []
        for j in range(V):
            b = 2 * pi * j / V; c, s = math.cos(b), math.sin(b); sq = (abs(c) ** 3.4 + abs(s) ** 3.4) ** (-1 / 3.4); big = 1 + .26 * fbm((t * 9 + seed, c * 1.1 + s * 1.7, seed), 1, 4); x = cx + ca * c * sq * h * big; y = s * sq * w * big; z = cz + sa * c * sq * h * big; n = Vector((ca * c * abs(c) ** 1.4, s * abs(s) ** 1.4, sa * c * abs(c) ** 1.4)).normalized()
            p = Vector((x, y, z)); zz = z + .05 * x + 1.3 * n3((x * .04, y * .05, seed), 1) + .25 * n3((x * .25, y * .25, z * .3), 1); flat = math.hypot(n.x, n.y); d = bed(zz) * flat ** .8
            g = noise.voronoi(Vector((x / 8 + seed, y / 8, z / 19)))[0]; d -= .7 * math.exp(-((g[1] - g[0]) / .04) ** 2) * (.25 + .75 * flat)  # upright joints
            f = noise.cell(Vector((x / 6.5 + seed * 3, y / 6.5, math.floor(zz / 7) * .7))); d -= max(0, f - .62) * 5.5 * flat  # slabs that fell away
            under = max(0, -n.z); d -= under * 1.1 * max(0, n3((x * .09, y * .16, seed + 5), 1) + .2); d += .5 * fbm((x * .22, y * .22, z * .3), 1, 4, seed) + .16 * fbm((x, y, z * 1.6), 1, 3, seed)
            q.append(p + n * d)
        rows.append(q)
    bm = _strip(rows, True, lambda i, j: (i * .8, j * .7)); bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    # laid out far finer than needed, because the beds run level while the mesh follows the arch; then thinned, which keeps the ledges straight
    me = bpy.data.meshes.new('a'); bm.to_mesh(me); bm.free(); ob = bpy.data.objects.new('a', me); bpy.context.collection.objects.link(ob); q = ob.modifiers.new('d', 'DECIMATE'); q.ratio = tris / (U * V * 2); ev = ob.evaluated_get(bpy.context.evaluated_depsgraph_get()); bm = bmesh.new(); bm.from_mesh(ev.to_mesh()); ev.to_mesh_clear(); bpy.data.objects.remove(ob); m.t(bm, 'plain', (.5, .5, .5), jit=0, wear=0)
    for i in range(9):  # tall boulders beside the legs, sunk deep, since the shore under an arch is never at the same height
        g = 1 if i % 2 else -1; s = r.uniform(3.6, 6.4); h = r.uniform(6, 8.5); m.t(rock(seed * 20 + i, s, s * r.uniform(.75, 1.1), h, 2 if far else 3, 26, .56, .07), 'plain', (.5, .5, .5), m=T(g * r.uniform(37, 50), r.choice((-1, 1)) * r.uniform(16, 22), -13) @ Rot(r.uniform(-.3, .3), r.uniform(-.3, .3), r.random() * 6), jit=0, wear=0)
    a = [round(min(v.co[i] for v in m.bm.verts), 1) for i in range(3)]; b = [round(max(v.co[i] for v in m.bm.verts), 1) for i in range(3)]; print('BOX', name, a, b, 'old (-52.6, -18, -19) (52.6, 18, 51)'); return m
if __name__ == '__main__': p = Pack('arches.bin'); [p.add(arch(n, s, tris=3000 if f else 17000, far=f), lods=(1,), sharp=.62, ao=9) for n, s in (('arch0', 3), ('arch1', 10)) for f in (False, True)]; p.save()
