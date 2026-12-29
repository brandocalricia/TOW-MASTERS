# Hidden areas: small scenic pockets beside the route. x = metres outward from the pocket's centre (positive = away from the river),
# y = forward. The river-side edge is at x = -9. Parts painted with emission light up when the player finds the place.
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from hard import *
from hard import _box, _tube
from shipkit import letters
from lib import _strip
import ice
from redrock_pal import B
def isle(m, layer, col, r=9, h=1.1, seed=1, paint=None, n=48, squash=.9, hole=0):
    def f(u, v):
        x, y = (u - .5) * 2.6 * r, (v - .5) * 2.6 * r; d = math.hypot(x, y / squash) / r * (1 + .14 * fbm((x * .15, y * .15, seed), 1, 3, seed)); z = h * (1 - max(0, d - .25) ** 2 * 1.9) + .22 * fbm((x * .4, y * .4, 0), 1, 4, seed) - (hole * math.exp(-(d * 2.4) ** 4) if hole else 0); return (x, y, max(z, -2.5) if d < .8 else max(z * (1.6 if z < 0 else 1) - 6 * smooth(.95, 1.35, d), -9))  # dives under the bed all round, so its square edge never shows
    m.add(surf(f, n, n), layer, col, paint=paint, jit=0); return lambda x, y: f(x / 2.6 / r + .5, y / 2.6 / r + .5)[2]
def tone(c, a, b): k = R.uniform(a, b); return tuple(q * k for q in c)  # one factor for all three, or grey boards turn pink and green
def cabin(m, M, w=3.4, l=4.4, h=2.4, wall=(.2, .13, .08), roof=(.1, .1, .1), glow=(1, .6, .2)):
    """Log cabin: logs with saddle corners and sawn ends, shingles, framed windows, a plank door, a stone chimney."""
    n = int(h / .28)
    for z in range(n):
        q = tone(wall, .82, 1.18)
        for sx in (-1, 1): m.add(_tube([(sx * w / 2, -l / 2 - .22, .14 + z * .28), (sx * w / 2, l / 2 + .22, .14 + z * .28)], .15, 9), 'bark', q, m=M); m.add(_tube([(-w / 2 - .22, sx * l / 2, .28 + z * .28), (w / 2 + .22, sx * l / 2, .28 + z * .28)], .15, 9), 'bark', q, m=M)
        for sx in (-1, 1):
            for sy in (-1, 1): m.add(cyl(.125, .012, 9, 0), 'wood', (.42, .3, .18), m=M @ T(sx * w / 2, sy * (l / 2 + .222), .14 + z * .28) @ Rot(x=-sy * pi / 2)); m.add(cyl(.125, .012, 9, 0), 'wood', (.42, .3, .18), m=M @ T(sx * (w / 2 + .222), sy * l / 2, .28 + z * .28) @ Rot(y=sx * pi / 2))
    sl = math.hypot(w / 2 + .6, 1.55); a = math.atan2(1.55, w / 2 + .6); L = l + 1.2; nr, nc = 6, max(8, round(L / .33))
    for sx in (-1, 1):
        S_ = M @ T(0, 0, h + 1.3) @ Rot(z=0 if sx > 0 else pi) @ Rot(y=a); m.add(box(sl, L, .05, 0, 1), 'wood', DARK, m=S_ @ T(sl / 2, 0, -.05))
        for i in range(nr):
            for k in range(nc):
                if R.random() < .03: continue
                m.add(box(sl / nr * 1.22, L / nc - .012, .03, 0, 1), 'wood', tone(roof, .6, 1.35), m=S_ @ T(sl / nr * (i + .5) + .02 + R.uniform(-.02, .02), -L / 2 + L / nc * (k + .5), .012) @ Rot(y=.075), jit=0)
        for y in (-L / 2 - .02, L / 2 + .02): m.add(box(sl + .06, .05, .16, 0, 1), 'wood', wall, m=S_ @ T(sl / 2, y, -.06))
    m.add(_tube([M @ Vector((0, -L / 2, h + 1.34)), M @ Vector((0, L / 2, h + 1.34))], .06, 7), 'wood', DARK)
    for sy in (-1, 1):
        for k in range(8): x = -w / 2 + (k + .5) * w / 8; m.add(box(w / 8 - .012, .07, 1.05 * (1 - abs(x) / (w / 2 + .1)) + .12, 0, 1), 'wood', tone(wall, .8, 1.3), m=M @ T(x, sy * l / 2, h + .5 * 1.05 * (1 - abs(x) / (w / 2 + .1))))
        F = M @ T(0, sy * (l / 2 + .17), 0) @ Rot(z=0 if sy < 0 else pi); window(m, F @ T(-.75, 0, 1.35), .72, .8, glow, frame=(.3, .2, .12), bars=(1, 1), layer='wood')
        if sy < 0: door(m, F @ T(.6, 0, 1.0), .8, 1.9, (.16, .24, .2), 'wood'); m.add(plank(.4, 1.2, .1, .01, 2), 'wood', GREY, m=F @ T(.6, -.3, .1) @ Rot(z=pi / 2))
    for sx in (-1, 1): window(m, M @ T(sx * (w / 2 + .17), 0, 1.35) @ Rot(z=sx * pi / 2), 1.0, .8, glow, frame=(.3, .2, .12), bars=(1, 1), layer='wood')
def chimney(m, x, y, z0, z1, w=.9):
    z = z0; k = 0
    while z < z1:
        hh = R.uniform(.2, .3)
        for sx in (-1, 1):
            for sy in (-1, 1): m.add(rock(k, w * .33, w * .33, hh * .62, 2, 9, .8), 'rock', tone((.22, .21, .2), .7, 1.3), at=(x + sx * w * .27, y + sy * w * .27, z + hh / 2)); k += 1
        z += hh
    m.add(box(w * 1.15, w * 1.15, .12, .03, 1), 'rock', (.2, .19, .18), at=(x, y, z)); m.add(cyl(.15, .3, 10, .01), 'rust', (.2, .1, .06), at=(x, y, z + .05))
def pinetree(m, x, y, z, h=7, s=1):
    """Spruce: whorls of hanging boughs, frayed at the edge."""
    m.add(_tube([(x, y, z - .5), (x + .1, y, z + h)], lambda t: .2 * s * (1 - t) + .02, 7), 'bark', (.14, .1, .07)); n = int(h * 1.25)
    for k in range(n):
        t = (k + .3) / n; r = ((1 - t) ** .85 * 1.75 + .12) * s; zz = z + h * (.14 + .85 * t); g = R.uniform(.8, 1.25); nb = 5 if t < .75 else 4
        for b in range(nb):
            a = b * 2 * pi / nb + k * 1.9 + R.uniform(-.25, .25); d = Vector((math.cos(a), math.sin(a), 0)); e = Vector((-d.y, d.x, 0)); q = r * R.uniform(.82, 1.15); o = Vector((x + .1 * t, y, zz))
            LF[0].add(surf(lambda u, v: o + d * q * v + e * (u - .5) * q * .75 * (.25 + math.sin(pi * min(1, v * .8 + .1)) * (1 if round(v * 3) % 2 else .72)) * (1 if v < .99 else .15) + Vector((0, 0, -.42 * q * v ** 1.3 + .1 * q * v ** 4 - abs(u - .5) * .3 * q)), 2, 3), 'lichen', ((.03 + .02 * t) * g, (.075 + .03 * t) * g, .025 * g), jit=.12)
    LF[0].add(lathe([(.09 * s, 0), (0, .5)], 5), 'lichen', (.05, .11, .03), at=(x + .1, y, z + h - .25))
def strings(m, a, b, n, col, sag=1.2): c = curve(a, b, 20, sag / 4); m.add(tube(c, .018, 4), 'plain', (.03, .03, .03)); [lantern(m, tuple(Vector(a).lerp(Vector(b), (i + .5) / n) + Vector((0, 0, -sag * 4 * ((i + .5) / n) * (1 - (i + .5) / n) / 4 - .5))), 1.7, col[i % len(col)]) for i in range(n)]
def crystals(m, x, y, z, n, l, col, emis=.6, spread=.6, layer='plain'):
    for k in range(n): d = Vector((R.gauss(0, spread), R.gauss(0, spread), 1)).normalized(); q, _ = between((0, 0, 0), d); r = l * R.uniform(.07, .13); L = l * R.uniform(.5, 1.1); m.add(lathe([(r * .9, 0), (r, L * .75), (0, L)], 6), layer, tone(col, .7, 1.2), m=T(x + R.gauss(0, l * .15), y + R.gauss(0, l * .15), z) @ q, emis=emis, rough=.25, jit=0)
def palm(m, x, y, z, h=5):
    P0 = [(x + .9 * (t / 8) ** 2, y, z + h * t / 8) for t in range(9)]; m.add(_tube([Vector(P0[0]).lerp(Vector(P0[-1]), 0)] and [Vector(P0[min(8, i // 2)]).lerp(Vector(P0[min(8, i // 2 + 1)]), (i % 2) / 2) for i in range(17)], lambda t: .17 * (1 - .4 * t) * (1 + .08 * (round(t * 34) % 2)), 9, True, .05, 6), 'bark', (.26, .2, .14)); e = Vector(P0[-1])
    for k in range(3): m.add(ball(.13, 10, 7), 'bark', (.2, .13, .07), at=tuple(e + Vector((.17 * math.cos(k * 2.1), .17 * math.sin(k * 2.1), -.16))))
    for k in range(11):  # fronds: a rib with leaflets on both sides
        a = k * 2.4; d = Vector((math.cos(a), math.sin(a), 0)); c = Vector((-d.y, d.x, 0)); lift = R.uniform(.5, 1.2); L = R.uniform(2.2, 2.8); at_ = lambda v: e + d * (L * math.sin(v * 1.35) / .976) + Vector((0, 0, lift * math.sin(v * 1.9) - 1.75 * v * v)); g = R.uniform(.75, 1.25)
        LF[0].add(surf(lambda u, v: at_(v) + c * (u - .5) * 1.05 * math.sin(pi * min(1, .12 + .84 * v)) ** .7 * (1 if round(v * 8) % 2 else .5) - Vector((0, 0, abs(u - .5) * .6)) + d * abs(u - .5) * .25, 2, 8), 'plain', (.09 * g, .19 * g, .035 * g), jit=.12)  # a fold down the rib, the edge torn into fingers
def smooth(a, b, x): t = min(max((x - a) / (b - a), 0), 1); return t * t * (3 - 2 * t)
OLD_WEIGHT = {'pine0': 16600, 'pine1': 37000, 'coral0': 13000, 'coral1': 20700, 'redrock1': 15600, 'glacier0': 9300, 'glacier1': 14400, 'sunken0': 26700, 'sunken1': 15700, 'storm0': 5200, 'storm1': 13400}
class Has:  # a bmesh that carries the layers of a Model
    def __init__(s, bm): s.bm = bm; s.uv = bm.loops.layers.uv['uv']; s.col = bm.verts.layers.float_color['col']; s.mat = bm.verts.layers.float_color['mat']
LF = [Model('leaves')]  # foliage goes here: thinning would strip the trees
def done(P, m, tri=False, far=True):
    """Thins boards, walls and stones until the piece weighs no more than the one it replaced; leaves stay whole. The far version stands beyond 85 m."""
    n = lambda bm: sum(len(f.verts) - 2 for f in bm.faces); leaf = LF[0]; LF[0] = Model('leaves'); want = OLD_WEIGHT.get(P.file[6:-4] + m.name[4:5], 1e9) if far else 1700; k = min(1, (want * .93 - 1.8 * n(leaf.bm)) / n(m.bm)); print('MODEL', m.name, 'solid', n(m.bm), 'leaves', n(leaf.bm), 'keep %.2f' % k, flush=True); assert k > .12, 'leaves too heavy'
    me = bpy.data.meshes.new('d'); bmesh.ops.triangulate(m.bm, faces=[f for f in m.bm.faces if len(f.verts) > 4]); m.bm.to_mesh(me); o = bpy.data.objects.new('d', me); bpy.context.collection.objects.link(o); q = o.modifiers.new('d', 'DECIMATE'); q.ratio = k; ev = o.evaluated_get(bpy.context.evaluated_depsgraph_get()); e = ev.to_mesh(); bm = bmesh.new(); bm.from_mesh(e); ev.to_mesh_clear(); bpy.data.objects.remove(o)
    full = Model.__new__(Model); full.__dict__.update(Has(bm).__dict__, name=m.name, trip=False); full.join(leaf); P.add(full, (1, .2) if far else (1,), tri=tri, ao=2.5)
def bed(b, f): i = math.floor(b); q = b - i; return f(i) + (f(i + 1) - f(i)) * smooth(.55, 1, q)  # beds of stone meet in a rounded step, never in a saw
def shorestones(m, z, r, n, col, layer='rock', squash=.9, seed=0):
    for k in range(n): a = k * 2.399 + seed; q = r * R.uniform(.92, 1.06); x, y = math.cos(a) * q, math.sin(a) * q * squash; x = max(x, -8.2); s_ = R.uniform(.2, .55); m.add(rock(k + seed, s_ * 1.2, s_, s_ * .75, 2, 9, .75), layer, tone(col, .75, 1.25), at=(x, y, max(z(x, y), -.15)))
def guide(P, k):  # one of the six markers that lead round the headland into the pocket; its foot is at 0, the river side is -x
    m = Model('guide'); R.seed(11)
    if k == 'pine': m.add(tube([(0, 0, -2), (.05, 0, 1.2), (0, .03, 2.6)], .09, 9), 'bark', (.16, .11, .07)); m.add(tube([(0, 0, 2.3), (-.35, 0, 2.62), (-.7, 0, 2.6)], .045, 7), 'wood', DARK); lantern(m, (-.66, 0, 1.85), 2.5)
    if k == 'coral': [m.add(tube([(.1 * math.cos(a), .1 * math.sin(a), -2), (.03 * math.cos(a), .03 * math.sin(a), 1.6), (.2 * math.cos(a), .2 * math.sin(a), 2.5)], .05, 7), 'bark', (.32, .24, .13)) for a in (0, 2.1, 4.2)]; m.add(lathe(smooth_profile([(.16, 2.2), (.3, 2.45), (.26, 2.9), (.05, 3.15)], 5), 14), 'plain', (.1, .75, 1), emis=.9, jit=0)
    if k == 'redrock': [m.add(rock(i + 3, .62 - .09 * i, .58 - .08 * i, .26, 3, 12, .72), 'redrock', B[i % 7], at=(.05 * math.sin(i * 2), .05 * math.cos(i * 3), -.1 + i * .42)) for i in range(6)]; m.add(tube([(-.62 + .12 * abs(math.sin(t)), .34 * (1 - t / 13) * math.cos(t), .85 + .34 * (1 - t / 13) * math.sin(t)) for t in [i * .5 for i in range(24)]], .04, 6), 'plain', (1, .5, .1), emis=1, jit=0)
    if k == 'neon': m.add(tube([(0, 0, -3), (0, 0, 3.4)], .09, 8), 'steel', IRON); m.add(box(.1, 2.1, 1.1, .06), 'paintrust', (.06, .08, .11), at=(-.12, 0, 2.7)); m.add(tube([(-.22, -.8, 2.7), (-.22, .75, 2.7), (-.22, .3, 3.05), (-.22, .75, 2.7), (-.22, .3, 2.35)], .05, 7), 'plain', (1, .06, .5), emis=1, jit=0)
    if k == 'glacier': crystals(m, 0, 0, -.5, 7, 2.6, (.2, .7, 1), .8, .4); m.add(rock(3, .8, .7, .5, 3), 'snow', (.8, .88, .94), at=(.1, 0, -.1))
    if k == 'sunken': m.add(lathe(smooth_profile([(.5, -2), (.5, .2), (.38, .4), (.34, 1.6), (.36, 1.75), (.1, 1.72)], 4), 18), 'stone', (.5, .46, .38)); moss(m, .1, 3, (.08, .13, .03), .9, 2, .9); lantern(m, (0, 0, 1.72), 2.6, (.45, 1, .7))
    if k == 'storm': m.add(cyl(.6, .8, 16, .12), 'paintrust', (.6, .08, .04), at=(0, 0, .1)); m.add(tube([(0, 0, .4), (0, 0, 2.7)], .07, 8), 'steel', IRON); lantern(m, (0, 0, 2.5), 3, (1, .75, .35))
    P.add(m, (.8,), ao=1.2)
def pine():
    P = Pack('areas_pine.bin'); R.seed(4); m = Model('area0')  # Mill Pond
    z = isle(m, 'lichen', (.1, .15, .045), 9, 1.2, 3); M = T(1.5, 1, z(1.5, 1) - .1); cabin(m, M, 4, 5, 3.4, (.18, .13, .09), (.13, .07, .05)); chimney(m, 2.5, 2.4, z(2.5, 2.4) + 3.6, z(2.5, 2.4) + 5.9, 1.0); shorestones(m, z, 8.6, 26, (.22, .21, .2)); [leaves(LF[0], [((x + R.gauss(0, .1), y + R.gauss(0, .1), z(x, y)), (R.gauss(0, .35), R.gauss(0, .35), 1)) for _ in range(5)], .45, .06, (.1, .17, .04)) for x, y in [(R.uniform(-6.5, 6.5), R.uniform(-6, 6)) for _ in range(13)]]
    m.add(box(.5, 6.2, .06, 0, 1), 'wood', WOOD, at=(-1.45, 4.2, 4.05), rot=(.03, 0, 0)); [m.add(box(.05, 6.2, .3, 0, 1), 'wood', GREY, at=(-1.45 + q * .27, 4.2, 4.18), rot=(.03, 0, 0)) for q in (-1, 1)]; [m.add(tube([(-1.45 + q * .3, y, -.5), (-1.45 + q * .2, y, 4.0)], .07, 8), 'wood', DARK) for y in (3.2, 5.0, 6.9) for q in (-1, 1)]
    for k in range(6): m.add(rock(k, .7, .6, .5, 3), 'rock', (.22, .21, .2), at=(-4.5 + R.gauss(0, 1.5), -5 + k * 1.9, .3))
    for x, y in ((5, -5), (7, 0), (6, 5), (2, 7.5), (0, -7)): pinetree(m, x, y, z(x, y), R.uniform(5, 8.5))
    strings(m, (-5.5, -5, 3.2), (-1, 1, 4.6), 6, ((1, .62, .22),)); [m.add(tube([(x, y, -1), (x, y, h)], .08, 8), 'wood', DARK) for x, y, h in ((-5.5, -5, 3.3),)]; lantern(m, (-3.2, 4.5, 1.1), 3); done(P, m)
    m = Model('area0_spin')  # the water wheel, turning about x
    for s in (-1, 1): m.add(torus(2.3, .09, 40, 8), 'wood', (.16, .11, .07), at=(s * .55, 0, 0), rot=(0, pi / 2, 0)); m.add(torus(1.75, .06, 36, 6), 'wood', (.16, .11, .07), at=(s * .55, 0, 0), rot=(0, pi / 2, 0)); [m.add(tube([(s * .55, 0, 0), (s * .55, 2.3 * math.cos(k * pi / 6), 2.3 * math.sin(k * pi / 6))], .06, 6), 'wood', (.18, .12, .08)) for k in range(12)]
    for k in range(20): m.add(plank(.62, 1.2, .05, .01, 2), 'wood', (.2, .15, .1), m=Rot(x=k * pi / 10) @ T(0, 0, 2.05) @ Rot(z=pi / 2) @ Rot(y=pi / 2))
    m.add(cyl(.16, 2.6, 12, .02), 'wood', DARK, m=T(-1.3, 0, 0) @ Rot(y=pi / 2)); done(P, m, far=False)
    R.seed(6); m = Model('area1')  # Lantern Cove
    def rim(u, v): a = -1.9 + 3.8 * u; r = 7.5 + 5 * v + 1.0 * fbm((a * 2, v * 2, 0), 1, 4, 2); return (math.cos(a) * r - 1, math.sin(a) * r, -2.4 + 9.4 * min(1, v * 2.4) ** .7 * (1 - (abs(u - .5) * 2) ** 3) + fbm((a * 3, v * 5, 1), 1, 4, 5) * .9)
    m.add(surf(lambda u, v: rim(1 - u, v), 70, 30), 'rock', (.2, .19, .18), jit=0); moss(m, .5, 20, (.08, .13, .035), 1.1, 1, .5)
    for k in range(7): a = -1.5 + k * .5; pinetree(m, math.cos(a) * 11, math.sin(a) * 11, 5.5, 6)
    for k in range(6): a = -1.7 + k * .56; b = a + 1.3; strings(m, (math.cos(a) * 7 - 1, math.sin(a) * 7, 5 + k % 2), (math.cos(b) * 6.5 - 1, math.sin(b) * 6.5, 5.4 - k % 2), 6, ((1, .55, .16), (1, .3, .1), (.95, .75, .3)), 2.2)
    for k in range(18): x, y = R.uniform(-6, 4.5), R.uniform(-5.5, 5.5); m.add(cyl(.32, .06, 10, .01), 'wood', WOOD, at=(x, y, .0)); lantern(m, (x, y, .05), 1.9, ((1, .55, .16), (1, .35, .12))[k % 2])
    hx = 2.5; [m.add(plank(.24, 4.4, .05), 'wood', GREY, m=T(hx + k * .26, 0, .7)) for k in range(9)]; [m.add(tube([(x, y, -2), (x, y, 1.0)], .09, 8), 'wood', DARK) for x in (hx, hx + 2.1) for y in (-2, 2)]; cabin(m, T(6, 0, .8), 2.6, 3, 2); done(P, m); guide(P, 'pine'); P.save()
def coral():
    P = Pack('areas_coral.bin'); R.seed(2); SAND = (.72, .58, .4); m = Model('area0')  # Blue Hole
    z = isle(m, 'sand', SAND, 9.5, .75, 4, None, 60, 1, 4.5)
    for k in range(40): a = R.uniform(0, 2 * pi); r = R.uniform(3.4, 5); m.add(rock(k, .4, .4, .4, 2, 9, .75, .5, 3), 'barnacle', R.choice(((.8, .25, .3), (.85, .5, .15), (.5, .25, .6), (.2, .5, .5))), at=(math.cos(a) * r, math.sin(a) * r, R.uniform(-.7, .3)))
    for k in range(26): a = k * .8; r = 2.9 + .5 * math.sin(k * 3); crystals(m, math.cos(a) * r, math.sin(a) * r, -1.0, 2, 1.6, (.05, .65, 1), .8, .3)
    m.add(cyl(3.3, .04, 48, 0), 'plain', (.02, .32, .8), at=(0, 0, .02), emis=.35, rough=.1, jit=0); [palm(m, x, y, z(x, y), R.uniform(4, 6)) for x, y in ((6.5, 2), (6, -3.5), (3.5, 6.5), (-1, -7.2), (7.4, .2))]; done(P, m)
    R.seed(5); m = Model('area1')  # Shipwreck Lagoon
    z = isle(m, 'sand', SAND, 10, .8, 9, None, 50, .85)
    def hu(u, v): t = v; a = u * pi; w = 2.6 * min(1, (1 - t) * 3) ** .6 * min(1, .7 + t * 1.5); d = 3.2 + .8 * (2 * t - 1) ** 2; return (math.cos(a) * w, -7 + 14 * t, 1.6 + .8 * (2 * t - 1) ** 2 - math.sin(a) ** .75 * d)
    W = T(2.2, .5, 2.1) @ Rot(.13, -.38, .45)  # heeled over, broken back to the sea, masts still up
    for i in range(12):  # long strakes, some sprung loose, a hole torn in the side
        j = R.randint(-3, 0)
        while j < 28:
            n = R.randint(5, 9); a0, a1 = max(j, 0) / 28 + .004, min(j + n, 28) / 28 - .004; j += n
            if a1 - a0 < .05 or R.random() < .12 or (1 < i < 6 and .3 < (a0 + a1) / 2 < .52): continue
            lift = R.choice((0, 0, 0, .14)); m.add(surf(lambda u, v, i=i, a0=a0, a1=a1, lift=lift: Vector(hu((i + .04 + .92 * u) / 12, a0 + (a1 - a0) * v)) * (1 + lift * .3 * v * v), 2, 7, thick=.07), 'wood', tone((.24, .17, .11), .65, 1.25), m=W)
    for q in (0, 1): m.add(tube([Vector(hu(q, k / 28)) + Vector((0, 0, .06)) for k in range(29)], .13, 7), 'wood', (.3, .21, .12), m=W)
    m.add(tube([Vector(hu(.5, k / 28)) * 1.03 for k in range(29)], .17, 7), 'wood', DARK, m=W); m.add(tube([(0, 6.6, 1.9), (0, 8.8, 3), (0, 11, 3.6)], lambda t: .17 * (1 - .5 * t), 8), 'wood', (.25, .18, .12), m=W)
    for k in range(9): m.add(plank(.42, 4.4 - .3 * abs(k - 4), .07, .02, 2), 'wood', GREY, m=W @ T(0, -6.2 + k * .46, 1.5) @ Rot(z=pi / 2))  # what is left of the deck
    for j in range(0, 29, 2): m.add(tube([Vector(hu(i / 14, j / 28)) * .97 for i in range(15)], .1, 6), 'wood', DARK, m=W)
    for y, h in ((-2.6, 9.5), (3, 7)): m.add(tube([(0, y, -1), (.2, y, h)], .2, 9), 'wood', (.25, .18, .12), m=W); m.add(tube([(-2.6, y, h * .75), (2.6, y, h * .8)], .1, 7), 'wood', (.25, .18, .12), m=W); m.add(surf(lambda u, v, y=y, h=h: ((u - .5) * 4.6, y + .4 * math.sin(v * 3), h * .74 - 2.2 * v * (1 - .5 * max(0, fbm((u * 4, y, 0), 1, 3)))), 14, 8, thick=.015), 'plain', (.5, .45, .36), m=W)
    m.add(box(1.0, .65, .5, .04), 'wood', (.25, .13, .06), at=(-3.6, -3, z(-3.6, -3) + .25)); [m.add(cyl(.09, .02, 10, .004), 'steel', (1, .62, .13), m=T(X, Y, z(X, Y) + .02 if abs(X + 3.6) > .5 or abs(Y + 3) > .33 else z(-3.6, -3) + .5 + .16 * R.random() * (1 - abs(X + 3.6))) @ Rot(R.gauss(0, .25), R.gauss(0, .25), 0), emis=.35, jit=0) for i in range(70) for X, Y in [(-3.6 + R.uniform(-.47, .47), -3 + R.uniform(-.3, .3)) if i < 38 else (-3.6 + R.gauss(-.3, .7), -3 + R.gauss(-.2, .6))]]  # heaped in the chest, the rest lies on the sand
    [palm(m, x, y, z(x, y), R.uniform(4, 6)) for x, y in ((7, 5), (7.5, -4), (-2, 7.5))]; lantern(m, (-2.4, -4.4, z(-2.4, -4.4)), 3); done(P, m); guide(P, 'coral'); P.save()
def redrock():
    P = Pack('areas_redrock.bin'); R.seed(3); col = strata(B, 8); GL = ((1, .55, .15), (.95, .85, .6), (.3, .9, .8)); m = Model('area0')  # Painted Cave
    big = lambda c: col(Vector((c.x * .25, c.y * .12, c.z * .33 + .02 * c.y)))
    A0, A1 = -.32, pi + .32
    def face(f, toward, nu, nv, **k):  # shows the side that looks along `toward`
        p = Vector(f(.5, .5)); n = (Vector(f(.51, .5)) - p).cross(Vector(f(.5, .51)) - p); g = f if n.dot(Vector(toward)) > 0 else (lambda u, v: f(1 - u, v)); m.add(surf(g, nu, nv), 'redrock', B[1], jit=0, **k)
    def rim(a): return 1 + .13 * fbm((math.cos(a) * 1.7, math.sin(a) * 1.7, 3), 1, 3, 4)
    def crag(u, v):  # thick rock round the mouth, running back into the canyon wall
        a = A0 + (A1 - A0) * u; q = v ** .8; w = rim(a) * (1 - q) + (1 + .2 * fbm((math.cos(a) * 1.3, math.sin(a) * 1.3, 9), 1, 3, 7)) * q; y, z = math.cos(a) * (4.7 + 12.3 * q) * w, math.sin(a) * (6.2 + 12.5 * q) * w; x = -6.3 - 1.5 * math.sin(pi * min(1, v * 2.2)) * (v < .455) + 21 * v ** 2.3
        e = smooth(0, .1, v); b = z * .75 + fbm((x * .1, y * .1, z * .1), 1, 3, 3) * 2.4; i = math.floor(b); q2 = smooth(.15, 1, b - i); g = lambda i: n3((i * 5.3, y * .12, 1), 1); d = e * (.62 * (g(i) * (1 - q2) + g(i + 1) * q2) + 1.5 * fbm((x * .14, y * .14, z * .14), 1, 4, 5)); return (x - d, y * (1 + .03 * d), z + .25 * d)
    def cave(a, t):  # the chamber: opens wide behind the mouth and closes in a tall back wall
        f = (rim(a) * (1 - smooth(0, .3, t)) + smooth(0, .3, t)) * (1 + .75 * smooth(0, .4, t)) * math.sqrt(max(0, 1 - t ** 6)); return Vector((-6.3 + 9.5 * t + .5 * fbm((math.cos(a) * f * 2, math.sin(a) * f * 2, t * 3), 1, 4, 2) * smooth(0, .15, t), 4.7 * math.cos(a) * f, 6.2 * math.sin(a) * f * (1 - .1 * t)))
    face(crag, (-1, 0, .3), 150, 70, paint=lambda c: (tuple(x * y for x, y in zip(big(c)[0], (.86, .74, .68))),)); row = lambda v: .7 * v / .4 if v < .4 else math.sin(.35 + (pi / 2 - .37) * (v - .4) / .6) ** (1 / 3); face(lambda u, v: cave(A0 + (A1 - A0) * u, row(v)), (0, 0, -1), 90, 60, paint=lambda c: (tuple(x * .42 for x in big(c)[0]),))
    face(lambda u, v: Vector(crag(u, 1)).lerp(Vector((14.7, 0, -4)), v), (1, 0, 0), 60, 2)  # the shell is closed behind, or the packer takes the chamber for a sheet with two sides
    def mark(y0, z0, pts, g, s=1.0, w=.075):  # paintings on the back wall
        q = []
        for x, y in pts:
            Y, Z = y0 + x * s, z0 + y * s; a = math.atan2(Z / 5.6, Y / 4.7); r = math.hypot(Z / 5.6, Y / 4.7); lo, hi = .5, 1
            for _ in range(24): t = (lo + hi) / 2; lo, hi = (t, hi) if 1.75 * math.sqrt(max(0, 1 - t ** 6)) > r else (lo, t)
            q.append(cave(a, lo) + Vector((-.14, 0, 0)))
        m.add(tube(q, w, 6), 'plain', g, emis=.75, jit=0)
    for k in range(5): y = -5 + k * 2.4; [mark(y, 1.6, q, GL[1]) for q in ([(0, 0), (.1, 1), (0, 2)], [(-.6, 1.8), (0, 1.3), (.6, 1.9)], [(-.4, -.7), (0, 0), (.4, -.7)], [(.28 * math.cos(t), 2.4 + .3 * math.sin(t)) for t in [i * .7 for i in range(10)]])]
    mark(-1.6, 6.6, [(1.5 * (1 - i / 34) * math.cos(i * .5), 1.5 * (1 - i / 34) * math.sin(i * .5)) for i in range(32)], GL[0], 1, .11); mark(3, 6, [(-2, 0), (-1, .8), (0, .2), (1, .9), (2, .1)], GL[2], 1, .1); [mark(-3 + .7 * k, 4.9 + .1 * math.sin(k), [(0, 0), (.05, .3)], GL[2], 1, .1) for k in range(9)]
    isle(m, 'redrock', B[3], 6.6, .5, 2)
    for k in range(3): m.add(tube([(1 + .5 * math.cos(k * 2.1), .5 * math.sin(k * 2.1), .5), (1, 0, 1.0)], .09, 7), 'bark', (.1, .07, .05))
    m.add(lathe(smooth_profile([(.32, .5), (.4, .8), (.2, 1.3), (0, 1.9)], 5), 12, False, .4, 2), 'plain', (1, .42, .08), at=(1, 0, 0), emis=1, jit=0)
    for k in range(9): s_ = (-1) ** k; m.add(rock(k + 60, R.uniform(.8, 1.9), R.uniform(.8, 1.8), R.uniform(.7, 1.5), 3, 13, .72), 'redrock', B[1], paint=big, at=(R.uniform(-8, -5.5), s_ * R.uniform(6, 13), R.uniform(-.3, .2)), jit=0)
    bmesh.ops.transform(m.bm, matrix=Rot(z=-.6), verts=m.bm.verts); P.add(m, (.55, .12), tri=True, ao=7)
    R.seed(9); m = Model('area1'); isle(m, 'redrock', B[3], 9, .6, 6)  # Echo Basin
    for k in range(7):
        a = -1.9 + k * .63; x, y = math.cos(a) * 8, math.sin(a) * 8.5; h = 5 + 3 * math.sin(k * 2.1) ** 2; b = a + .32; x2, y2 = math.cos(b) * 8, math.sin(b) * 8.5
        m.add(tube([(x, y, -2), (x, y, h * .6), (x * .6 + x2 * .4, y * .6 + y2 * .4, h), (x2, y2, h * .55), (x2 * 1.02, y2 * 1.02, -2)], lambda t: 1.0 - .35 * math.sin(t * pi), 22, True, .3, .8, k) if False else ledged(_tube([(x, y, -2), (x, y, h * .3), (x, y, h * .6), (x * .8 + x2 * .2, y * .8 + y2 * .2, h * .88), (x * .55 + x2 * .45, y * .55 + y2 * .45, h), (x * .2 + x2 * .8, y * .2 + y2 * .8, h * .84), (x2, y2, h * .55), (x2 * 1.02, y2 * 1.02, -2)], lambda t: 1.05 - .4 * math.sin(t * pi), 22, True, .22, .8, k), k), 'redrock', B[1], paint=lambda c: col(c * .6), jit=0)
        for j in range(3): m.add(tube([(x * .75 + x2 * .25 + (j - 1) * .5, (y + y2) / 2, h - .8), (x * .75 + x2 * .25 + (j - 1) * .5, (y + y2) / 2, h - 2.4 - j * .3)], .015, 4), 'plain', DARK); m.add(cyl(.11, 1.1, 10, .02), 'steel', (.95, .6, .22), at=(x * .75 + x2 * .25 + (j - 1) * .5, (y + y2) / 2, h - 3.5 - j * .3), emis=.3, jit=0)
    for r in (2, 3.4, 4.8): [m.add(rock(int(r * 9 + k), .24, .24, .2, 2), 'redrock', B[k % 7], at=(math.cos(k * 2 * pi / (r * 5)) * r, math.sin(k * 2 * pi / (r * 5)) * r, .55)) for k in range(int(r * 5))]; m.add(torus(r - .5, .05, 60, 6), 'plain', (1, .6, .2), at=(0, 0, .62), emis=.8, jit=0)
    crystals(m, 0, 0, .4, 9, 2.2, (1, .5, .15), .7); done(P, m, True); guide(P, 'redrock'); P.save()
def ledged(bm, seed):
    bm.normal_update(); new = [v.co + Vector((v.normal.x, v.normal.y, 0)) * (.3 * bed(b, lambda i: n3((0, 0, i), 1.7, seed)) - .16 * math.exp(-(((b % 1) - .86) / .12) ** 2)) for v in bm.verts for b in [v.co.z * 1.5 + .7 * fbm(v.co, .4, 3, seed)]]
    for v, p in zip(bm.verts, new): v.co = p
    return bm
# Neon: areas_neon.py
def glacier():
    P = Pack('areas_glacier.bin'); ICE, DEEP, SNOW = (.12, .5, .86), (.02, .22, .55), (.86, .9, .94); ic = lambda c: (tuple(a * k + b * (1 - k) for k in [min(1, max(0, .5 + 1.3 * fbm(c, .5, 4, 3)))] for a, b in zip(ICE, DEEP)),); R.seed(2); m = Model('area0')  # Crystal Cavern
    def arch(u, v): a = u * pi; r = 6.5 + 1.2 * math.sin(v * 5) - 1.5 * v; return (-7 + 15 * v, math.cos(a) * r, -1.5 + math.sin(a) * r * 1.35 + .5 * fbm((u * 5, v * 5, 0), 1, 4, 2))
    m.add(surf(arch, 60, 40), 'snow', ICE, paint=ic, rough=.35, jit=0); m.add(surf(lambda u, v: Vector((arch(1 - u, v)[0], arch(1 - u, v)[1] * 1.45, arch(1 - u, v)[2] * 1.4 + .6 + .7 * fbm((u * 6, v * 5, 3), 1, 4, 4))), 70, 40), 'snow', ICE, paint=lambda c: (SNOW,) if c.z > 6.5 + 2 * fbm(c, .4, 3, 1) else ic(c), jit=0); m.add(surf(lambda u, v: Vector(arch(u, 0)).lerp(Vector((arch(u, 0)[0], arch(u, 0)[1] * 1.45, arch(u, 0)[2] * 1.4 + .6)), v) + Vector((-.8 * math.sin(v * pi), 0, 0)), 50, 8), 'snow', ICE, paint=ic, rough=.3, jit=0); m.add(surf(lambda u, v: (8 - 1.5 * v, math.cos(u * pi) * 6 * (1 - v), -1.5 + math.sin(u * pi) * 8 * (1 - v)), 24, 10), 'snow', DEEP, jit=0); isle(m, 'snow', ICE, 7.6, .55, 3, None, 30)
    for k in range(15): s = R.choice((-1, 1)); crystals(m, R.uniform(-5, 6.5), s * R.uniform(2.6, 4.8), .2, 5, R.uniform(1.5, 3.6), R.choice(((.15, .7, 1), (.45, .3, 1), (.1, .95, .85))), .65)
    def roof(x, y):  # the ice above (x, y): a hanging icicle needs something to hang from
        lo, hi = 0, pi
        for _ in range(24): a = (lo + hi) / 2; lo, hi = (a, hi) if arch(a / pi, (x + 7) / 15)[1] > y else (lo, a)
        return arch(a / pi, (x + 7) / 15)[2]
    for k in range(26): x, y = R.uniform(-6.5, 5), R.uniform(-3.4, 3.4); m.add(cyl(.13, R.uniform(.7, 2.2), 7, 0, r1=.01), 'snow', (.6, .82, .9), m=T(x, y, roof(x, y) + .12) @ Rot(x=pi), rough=.25)
    crystals(m, 5, 0, .2, 12, 5, (.3, .75, 1), .75, .35); done(P, m, True)
    R.seed(4); m = Model('area1'); z = isle(m, 'snow', SNOW, 10, 1.2, 5, None, 54, .9, 1.9)  # Aurora Bay
    m.add(cyl(2.9, .05, 40, 0), 'plain', (.05, .75, .7), at=(0, 0, .5), emis=.35, rough=.08, jit=0); [m.add(rock(k, .5, .45, .4, 3), 'rock', (.1, .11, .12), at=(math.cos(k * .42) * 3.4, math.sin(k * .42) * 3.2, .75)) for k in range(15)]
    def igloo(u, v):  # courses of cut snow blocks
        a = u * 2 * pi; c = v * 6; i = min(5, int(c)); f = c - i; n_ = (14, 14, 12, 10, 7, 4)[i]; g = (u * n_ + .5 * (i % 2)) % 1; e = min(f, 1 - f) * .45; e2 = min(g, 1 - g) * 2 * pi * 2 / n_; dent = .05 * (1 - smooth(0, .07, min(e, e2))) if v < .98 else 0; th = v * pi / 2; q = 2.05 - dent + .02 * n3((math.floor(u * n_ + .5 * (i % 2)), i, 0), 3.1); return (math.cos(a) * math.cos(th) * q, math.sin(a) * math.cos(th) * q, .62 + 2.25 * math.sin(th) * q / 2.05)
    m.add(surf(igloo, 84, 30, True), 'snow', SNOW, at=(5.3, 3.6, .1), jit=0); m.add(surf(lambda u, v: (5.3 - 1.4 - 1.4 * v, 3.6 + math.cos(u * pi) * .75, .6 + math.sin(u * pi) * 1.15), 14, 5, thick=.18), 'snow', SNOW); m.add(cyl(.62, .1, 20, 0), 'plain', (1, .55, .15), at=(3.7, 3.6, 1.15), rot=(0, pi / 2, 0), emis=.8, jit=0)
    for k in range(9): a = -1.6 + k * .4; q = Model('q'); q.add(ice.body(k + 20, R.uniform(.9, 1.5), R.uniform(1.0, 1.6), 2.4 + 1.5 * math.sin(k * 2), 1.6, 7, 4, .2), 'snow', ICE, jit=0); ice.look(q, k + 20, .5, .3, .75); m.join(q, T(math.cos(a) * 9, math.sin(a) * 9.5, .5) @ Rot(z=k * 1.7)); q.bm.free()
    [lantern(m, (x, y, z(x, y)), 3, (.4, 1, .75)) for x, y in ((-4, -3.5), (-4.4, 3), (2, -5.5))]; done(P, m, True); guide(P, 'glacier'); P.save()
def flower(m, x, y, z, col):
    """A stalk with a ring of petals, tilted a little to the light."""
    m.add(tube([(x, y, z - .45), (x + .02, y, z)], .012, 5), 'plain', (.09, .19, .04)); M = T(x + .02, y, z) @ Rot(R.uniform(-.4, .4), R.uniform(-1.0, -.3), 0) @ Rot(z=R.uniform(0, 6)); bm = bmesh.new(); c = bm.verts.new((0, 0, 0))
    for k in range(6): a = k * pi / 3; V = [bm.verts.new((math.cos(a + d) * q, math.sin(a + d) * q, h)) for d, q, h in ((-.36, .17, .07), (0, .27, .1), (.36, .17, .07))]; bm.faces.new((c, V[0], V[1])); bm.faces.new((c, V[1], V[2]))
    LF[0].add(bm, 'plain', col, m=M, emis=.08); m.add(ball(.055, 6, 4), 'plain', (.95, .7, .1), m=M @ T(0, 0, .02))
def sunken():
    P = Pack('areas_sunken.bin'); MARB, OLD = (.55, .5, .42), (.42, .38, .32); R.seed(3); m = Model('area0')  # Market Atrium
    m.add(lathe([(0, .3), (7.95, .3), (8.02, .24), (8.05, -.02), (8.5, -.02), (8.56, -.08), (8.58, -2.6)], 72), 'stone', OLD)
    for i, (r0, r1, n_) in enumerate(((1.75, 3.0, 11), (3.0, 4.3, 17), (4.3, 5.6, 23), (5.6, 6.8, 29), (6.8, 8.0, 34))):  # worn paving in rings, some stones sunk or gone
        for k in range(n_):
            if R.random() < .05: continue
            a0, a1 = 2 * pi * (k + .5 * (i % 2)) / n_, 2 * pi * (k + 1 + .5 * (i % 2)) / n_; dz, tx, ty = R.uniform(-.035, .02), R.uniform(-.03, .03), R.uniform(-.03, .03)
            def stone(u, v): e = min(u, 1 - u, v, 1 - v); q = r0 + .025 + (r1 - r0 - .05) * v; a = a0 + .025 / q + (a1 - a0 - .05 / q) * (1 - u); return (math.cos(a) * q, math.sin(a) * q, .4 + dz + tx * (u - .5) + ty * (v - .5) - (.1 if e == 0 else 0))
            m.add(_strip([[stone(u, v) for u in (0, .04, .5, .96, 1)] for v in (0, .04, .96, 1)], False, lambda a, b: (a * .4, b * .4)), 'stone', tone(MARB, .75, 1.2), jit=0)
    for k in range(9): a = k * .72 + .3; m.add(rock(k + 70, R.uniform(.35, .8), R.uniform(.3, .6), R.uniform(.25, .5), 2, 8, .7), 'stone', OLD, at=(max(-8.0, math.cos(a) * 8.3), math.sin(a) * 8.2, -.05))
    for k in range(12): a = k * pi / 6; x, y = math.cos(a) * 7.4, math.sin(a) * 7.4; m.add(lathe(smooth_profile([(.5, .3), (.42, .7), (.36, 1), (.34, 2.4), (.315, 2.43), (.34, 2.46), (.33, 4.6), (.5, 5), (.55, 5.1)], 3), 18), 'stone', tone(MARB, .85, 1.12), at=(x, y, 0)); m.add(box(1.15, 1.15, .16, .03, 1), 'stone', MARB, at=(x, y, 5.16), rot=(0, 0, a)); m.add(box(1.1, 1.1, .2, .03, 1), 'stone', OLD, at=(x, y, .42), rot=(0, 0, a)); m.add(tube([(math.cos(a) * 7.4 * math.cos(q), math.sin(a) * 7.4 * math.cos(q), 5.1 + 4.6 * math.sin(q)) for q in [i * pi / 24 for i in range(13)]], .1, 6), 'rust', (.12, .2, .17)); (k % 3) and ivy(m, [(x * .97, y * .97, 5.4 - j * .4) for j in range(11)], .22, 44, .24)
    for q in (.3, .7, 1.1): m.add(torus(7.4 * math.cos(q), .07, 60, 6), 'rust', (.12, .2, .17), at=(0, 0, 5.1 + 4.6 * math.sin(q)))
    for k in range(6):  # stalls with striped awnings
        a = k * pi / 3 + .4; M = Rot(z=a) @ T(4.6, 0, .4); c = R.choice(((.6, .1, .07), (.08, .3, .4), (.7, .45, .08), (.15, .35, .15))); [m.add(tube([(sx, sy, 0), (sx, sy, 2.2)], .05, 6), 'wood', DARK, m=M) for sx in (-.7, .7) for sy in (-1.1, 1.1)]; m.add(surf(lambda u, v: ((u - .5) * 1.9, (v - .5) * 2.7, 2.5 - (.5 - u) * .7 - .08 * math.sin(v * 9) ** 2), 6, 24, thick=.02), 'plain', c, m=M, paint=lambda p, c=c, M=M: (c if int(((M.inverted() @ p).y + 9) / .3) % 2 else WHITE,), jit=0); m.add(box(.9, 2.2, .8, .04), 'wood', WOOD, m=M @ T(0, 0, .4)); [m.add(ball(R.uniform(.1, .18), 10, 7), 'plain', R.choice(((.85, .3, .03), (.7, .05, .05), (.2, .4, .05), (.6, .5, .05))), m=M @ T(R.uniform(-.35, .35), R.uniform(-1, 1), .92)) for _ in range(12)]; lantern(m, tuple(M @ Vector((-.7, 1.1, 2.2))), 1.8, (.5, 1, .75))
    m.add(lathe(smooth_profile([(1.7, .4), (1.7, .9), (1.4, .95), (.3, 1), (.25, 1.9), (.9, 2.1), (.85, 2.2), (.12, 2.2), (.1, 2.9), (0, 3)], 4), 32), 'stone', MARB); m.add(cyl(1.35, .04, 28, 0), 'plain', (.1, .8, .6), at=(0, 0, .86), emis=.5, jit=0); moss(m, .1, 8, (.08, .13, .03), .42, 2, 1.1); done(P, m, True)
    R.seed(8); m = Model('area1'); z = isle(m, 'lichen', (.09, .15, .035), 9, .9, 7); L = T(2.6, .5, 0) @ Rot(.05, .11, .3)  # Clocktower Gardens
    m.add(_box(3.5, 3.5, 12, .06, 1), 'stone', OLD, m=L @ T(0, 0, 4.6))
    for sx in (-1, 1):  # long and short corner stones
        for sy in (-1, 1):
            for k in range(17): q = k % 2; m.add(box(.95 if q else .55, .55 if q else .95, .62, .025, 1), 'stone', tone(MARB, .82, 1.12), m=L @ T(sx * (1.8 - (.475 if q else .275)), sy * (1.8 - (.275 if q else .475)), .0 + k * .64), jit=0)
    for z_, w_, h_ in ((6.35, 3.95, .22), (10.55, 4.0, .2), (10.78, 4.35, .28), (1.0, 3.95, .25)): m.add(box(w_, w_, h_, .05, 2), 'stone', MARB, m=L @ T(0, 0, z_))
    for r in range(4):  # a louvred opening on every side, a door at the foot
        Q = L @ Rot(z=r * pi / 2) @ T(0, -1.76, 4.6); m.add(box(1.0, .1, 1.9, 0, 1), 'plain', (.03, .03, .03), m=Q, jit=0); [m.add(box(1.0, .12, .05, 0, 1), 'wood', GREY, m=Q @ T(0, -.05, -.8 + k * .23) @ Rot(x=.6)) for k in range(8)]; [m.add(box(.16, .2, 2.0, .02, 1), 'stone', MARB, m=Q @ T(sx * .58, -.04, 0)) for sx in (-1, 1)]; m.add(torus(.58, .1, 16, 6), 'stone', MARB, m=Q @ T(0, -.06, .95) @ Rot(x=pi / 2)); m.add(box(1.5, .24, .14, .02, 1), 'stone', MARB, m=Q @ T(0, -.06, -1.05))
    prof = [(3.05, 0)]; [prof.extend([(3.05 * (1 - (k + 1) / 11) + .1, 3.7 * (k + 1) / 11 - .02), (3.05 * (1 - (k + 1) / 11), 3.7 * (k + 1) / 11)]) for k in range(10)]; prof.append((0, 3.75)); m.add(lathe(prof, 4), 'stone', (.42, .16, .08), m=L @ T(0, 0, 10.92) @ Rot(z=pi / 4)); m.add(cyl(2.9, .06, 4, 0), 'wood', DARK, m=L @ T(0, 0, 10.9) @ Rot(z=pi / 4))
    for k in range(4): a = k * pi / 2 + pi / 4; m.add(tube([L @ Vector((math.cos(a) * 3.0, math.sin(a) * 3.0, 10.98)), L @ Vector((0, 0, 14.72))], .085, 7), 'stone', (.36, .13, .07))
    m.add(tube([L @ Vector((0, 0, 14.5)), L @ Vector((0, 0, 15.9))], .035, 6), 'steel', (.6, .4, .15)); m.add(ball(.13, 12, 8), 'steel', (.6, .4, .15), m=L @ T(0, 0, 14.95)); m.add(prism([(-.5, 0), (.35, .16), (.2, 0), (.35, -.16)], .02, 0, 1), 'steel', (.6, .4, .15), m=L @ T(0, 0, 15.6) @ Rot(z=.7))
    for r in range(4): Q = L @ Rot(z=r * pi / 2) @ T(0, -1.86, 8.6) @ Rot(x=pi / 2); m.add(cyl(1.35, .06, 40, .01), 'plain', (.95, .85, .6), m=Q, emis=.55, jit=0); m.add(torus(1.38, .12, 40, 8), 'steel', (.6, .4, .15), m=Q); [m.add(box(.07, .24, .05, .01, 1), 'plain', (.03, .03, .03), m=Q @ Rot(z=k * pi / 6) @ T(0, 1.12, .07)) for k in range(12)]; m.add(box(.08, .9, .04, .01), 'plain', (.03, .03, .03), m=Q @ Rot(z=.9) @ T(0, .42, .09)); m.add(box(.1, .62, .04, .01), 'plain', (.03, .03, .03), m=Q @ Rot(z=-1.3) @ T(0, .28, .1))
    ivy(m, [tuple(L @ Vector((-1.95 + .1 * math.sin(k), -1.9, 9 - k * .6))) for k in range(16)], .4, 150, .3)
    for k in range(42): x, y = R.uniform(-7, 7), R.uniform(-7, 7); q = R.choice(((.9, .15, .3), (.95, .6, .1), (.6, .3, .9), (.95, .9, .8))); (math.hypot(x - 2.6, y) > 2.8) and (leaves(LF[0], [((x + R.gauss(0, .15), y + R.gauss(0, .15), z(x, y)), (R.gauss(0, .5), R.gauss(0, .5), 1)) for _ in range(3)], .5, .09, (.08, .18, .04)), flower(m, x, y, z(x, y) + .42, q))
    [lantern(m, (x, y, z(x, y)), 3, (.5, 1, .75)) for x, y in ((-5, -3), (-5, 3.6), (-1, -5.5))]; done(P, m); guide(P, 'sunken'); P.save()
def storm():
    P = Pack('areas_storm.bin'); R.seed(3); m = Model('area0')  # Eye of the Storm: a drowned lighthouse
    for k in range(15): a = k * 2.4; f = 1 - .02 * k; m.add(rock(k, 1.7 * f, 1.5 * f, 1.3 * f, 3 if k in (1, 4, 6, 9) else 2, 14, .72), 'rock', tone((.12, .13, .14), .8, 1.25), at=(math.cos(a) * (1 + k * .3), math.sin(a) * (1 + k * .3), -.2))
    rad = lambda z: 2.12 - .072 * z + .22 * max(0, 1 - z / 2) ** 2; WH, RD = (.6, .58, .54), (.46, .05, .035)
    for z0, z1, c in ((-2.5, 2.4, WH), (2.4, 4.9, RD), (4.9, 7.4, WH), (7.4, 9.9, RD), (9.9, 10.5, WH)): n = max(1, round((z1 - z0) / 1.25)); m.add(lathe([(rad(z0 + (z1 - z0) * k / n), z0 + (z1 - z0) * k / n) for k in range(n + 1)], 26), 'stone', c, jit=0)
    for z_ in (2.4, 4.9, 7.4, 9.9): m.add(lathe([(rad(z_) - .01, z_ - .05), (rad(z_) + .05, z_ - .03), (rad(z_) + .05, z_ + .03), (rad(z_) - .01, z_ + .05)], 26), 'stone', WH)
    F = lambda a, z_: Rot(z=a) @ T(0, -rad(z_) - .02, z_); m.add(box(1.0, .16, 2.0, .03, 1), 'stone', WH, m=F(-1.2, 1.9)); m.add(box(.76, .18, 1.75, 0, 1), 'wood', (.06, .14, .13), m=F(-1.2, 1.85)); m.add(box(1.3, .8, .2, .02, 1), 'stone', WH, m=F(-1.2, .85))
    for a, z_ in ((-1.2, 4.2), (-.3, 6.2), (-1.9, 8.4)): m.add(box(.6, .14, .9, .02, 1), 'stone', WH, m=F(a, z_)); m.add(box(.4, .16, .7, 0, 1), 'plain', (.9, .62, .3), m=F(a, z_), emis=.5, jit=0)
    m.add(cyl(2.1, .14, 26, .03, bseg=1), 'steel', (.12, .12, .12), at=(0, 0, 10.5)); [m.add(prism([(0, 0), (.75, 0), (0, -.7)], .07, 0, 1), 'steel', (.12, .12, .12), m=T(0, 0, 10.5) @ Rot(z=k * pi / 5) @ T(0, 1.32, 0)) for k in range(10)]
    ring_ = lambda q, z_, n=17: [(q * math.cos(2 * pi * k / (n - 1)), q * math.sin(2 * pi * k / (n - 1)), z_) for k in range(n)]; [m.add(tube(ring_(2.0, z_), .028, 4), 'paintrust', RD) for z_ in (11.1, 11.6)]; [m.add(tube([(2 * math.cos(k * pi / 6), 2 * math.sin(k * pi / 6), 10.6), (2 * math.cos(k * pi / 6), 2 * math.sin(k * pi / 6), 11.6)], .03, 4), 'paintrust', RD) for k in range(12)]
    m.add(lathe([(1.1, 10.6), (1.1, 11.0)], 16), 'paintrust', RD); m.add(lathe([(1.02, 11.0), (1.02, 12.6)], 16), 'plain', (1, .8, .45), emis=.75, jit=0); m.add(lathe([(.35, 11.3), (.5, 11.8), (.35, 12.3)], 10), 'plain', (1, .9, .7), emis=1, jit=0)
    for k in range(8): a = k * pi / 4; m.add(tube([(1.08 * math.cos(a), 1.08 * math.sin(a), 11.0), (1.08 * math.cos(a), 1.08 * math.sin(a), 12.65)], .04, 4), 'steel', (.12, .12, .12))
    m.add(lathe([(1.35, 12.58), (1.38, 12.66), (1.05, 13.05), (.55, 13.4), (.16, 13.55), (.14, 13.7), (.2, 13.8), (.12, 13.95), (0, 14.0)], 16), 'paintrust', RD); m.add(tube([(0, 0, 13.9), (0, 0, 15)], .025, 4), 'steel', (.3, .3, .3)); waterline(m, .9, (.03, .05, .03), 1, .8); done(P, m)
    R.seed(8); m = Model('area1')  # Graveyard Shoal
    for k in range(12): m.add(rock(k + 5, 1.5, 1.3, .9, 3, 13, .72), 'rock', (.11, .12, .13), at=(R.uniform(-7, 7), R.uniform(-8, 8), -.35))
    for x, y, r, lean, s in ((-3, -5, .4, .75, 1), (3.5, 1, -1.2, 1.0, 1.3), (-2, 6, 2.2, .6, .9)):
        M = T(x, y, -.6) @ Rot(z=r) @ Rot(x=lean) @ S(s)
        def bow(u, v):  # flared bow with a keel; the after end is torn open
            q = u * 2 - 1; e = abs(q); fore = max(0, 1 - v ** 2.4); w = 1.85 * fore ** .75 * (math.sin(min(1, e * 1.25) * pi / 2) ** .8) * (.82 + .25 * e) + .015; return (math.copysign(w, q) if e > .001 else 0, -1 + 6 * v + .55 * e * v - .35 * (v == 0) * abs(n3((u * 9, x, 0), 1)), -1.45 + 2.95 * e ** 1.5 + .75 * v * v)
        def skin(c, I=M.inverted()): p_ = I @ c; g = fbm((p_.x, p_.y * 1.6, p_.z * .3), 1.1, 3, x); return ((.16, .05, .035) if p_.z < -.35 else (.62, .58, .5) if p_.z < -.18 else (.05, .10, .14), 'wreck' if g > .02 or p_.z < -.35 else 'paintrust')
        m.add(surf(bow, 22, 18, thick=.05), 'wreck', (.36, .13, .09), m=M, jit=0, paint=skin); [m.add(tube([Vector(bow(q, j / 9)) for j in range(10)], .07, 5), 'rust', (.2, .1, .06), m=M) for q in (0, 1)]
        for j in range(5): m.add(tube([Vector(bow(i / 8, .03 + j * .17)) * .97 + Vector((0, -.12 * (j == 0), .02)) for i in range(9)], .06, 4), 'rust', (.16, .075, .045), m=M)
        for j in range(4): a_, b_ = Vector(bow(.02, .1 + j * .18)), Vector(bow(.98, .1 + j * .18)); m.add(tube([a_, b_], .055, 4), 'rust', (.18, .08, .05), m=M)
        m.add(surf(lambda u, v: Vector(bow(.03, .34 + .6 * v)).lerp(Vector(bow(.97, .34 + .6 * v)), u) + Vector((0, 0, -.06)), 2, 6), 'wreck', (.26, .16, .11), m=M); m.add(tube([Vector(bow(.5, k_ / 5)) - Vector((0, 0, .05)) for k_ in range(6)], .08, 5), 'rust', (.16, .07, .045), m=M)
    for x, y, h in ((0, -1, 9), (5, -5, 7), (-5, 1.5, 6.5), (4, 6, 8)): t = (R.uniform(-.25, .25), R.uniform(-.25, .25)); m.add(tube([(x, y, -2), (x + t[0] * h, y + t[1] * h, h)], .2, 9), 'wood', (.2, .16, .12)); m.add(tube([(x + t[0] * h * .7 - 2, y + t[1] * h * .7, h * .7), (x + t[0] * h * .7 + 2, y + t[1] * h * .7, h * .74)], .1, 7), 'wood', (.2, .16, .12)); m.add(surf(lambda u, v, x=x, y=y, h=h, t=t: (x + t[0] * h * .7 + (u - .5) * 3.4, y + t[1] * h * .7 + .3 * math.sin(v * 4 + u * 3), h * .71 - 2.4 * v * (1 - .8 * max(0, fbm((u * 4, x, 0), 1, 3)))), 14, 8, thick=.015), 'plain', (.36, .36, .33)); lantern(m, (x + t[0] * h * .5, y + t[1] * h * .5 - .3, h * .5), 2.6, (.35, 1, .7))
    waterline(m, .5, (.03, .05, .03), .7, .8); done(P, m); guide(P, 'storm'); P.save()
for f in sys.argv[sys.argv.index('--') + 1:]: globals()[f]()
