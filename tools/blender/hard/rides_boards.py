# Skis, boards, foils. blender --background --factory-startup --python rides_boards.py -- [ids]
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from kit import *
import kit
R = random.Random(3)

def plank(L, W, T, rocker, wid, n=34, conc=0, chan=0, top=('graphic', '#ffffff'), bot=('graphic', '#ffffff'), rail=('gel', '#16181c'), m=8, edge=.45):
    """Board shell. wid(s) = half width share, rocker(s) = height, s = -1 tail .. 1 nose. Top sits at z = T + rocker."""
    S = [sin(pi / 2 * (2 * i / (n - 1) - 1)) for i in range(n)]; lines, paints = [], []
    xs = [-1 + 2 * i / m for i in range(m + 1)]
    def pt(s, x, z): return (x * W / 2 * wid(s), s * L / 2, z + rocker(s))
    def taper(s): return lerp(.35, 1, min(1, (1 - abs(s)) / .16) ** .6)
    in_ = 1 - .012 / (W / 2)
    for x in xs: lines.append([pt(s, x * in_, T * lerp(.5, 1, taper(s)) - conc * (1 - x * x)) for s in S]); paints.append(top)
    paints[-1] = rail
    lines.append([pt(s, 1, T * lerp(.5, edge + .25, taper(s))) for s in S]); paints.append(rail)
    lines.append([pt(s, 1, T * lerp(.45, edge - .1, taper(s))) for s in S]); paints.append(rail)
    for x in reversed(xs):
        def z(s, x=x):
            c = chan * max(0, cos(x * pi * 2.5)) * smooth(.35, .8, abs(s)) * (1 - smooth(.88, 1, abs(s))) if chan else 0
            return T * .5 * (1 - taper(s)) + c * (abs(x) < .95)
        lines.append([pt(s, x * in_, z(s)) for s in S]); paints.append(bot)
    paints[-1] = rail
    lines.append([pt(s, -1, T * lerp(.45, edge - .1, taper(s))) for s in S]); paints.append(rail)
    lines.append([pt(s, -1, T * lerp(.5, edge + .25, taper(s))) for s in S]); paints.append(rail)
    p = grid_rows(lines, False, True, paints=paints, to='out', ang=40); g = SURF.index('graphic'); p.bm.normal_update()
    for f in p.bm.faces:
        if f.material_index == g:
            up = f.normal.z > 0
            for l in f.loops: x, y = l.vert.co.x / W + .5, l.vert.co.y / L + .5; l[p.uv].uv = (y, x * .5 if up else 1 - x * .5)
    return p
def twin(tip=.55, p=2.6): return lambda s: (1 - abs(s) ** p) ** tip
def rock(a, b=None, p=2.4, flat_=.12): return lambda s: (a if s > 0 or b is None else b) * max(0, (abs(s) - flat_) / (1 - flat_)) ** p

def ringfoot(z, cx, rx, ry, tip=0, n=24, e=2.4):
    o = []
    for i in range(n):
        a = tau * i / n; c, s = cos(a), sin(a); x = math.copysign(abs(c) ** (2 / e), c); y = math.copysign(abs(s) ** (2 / e), s); k = 1 - .12 * max(0, -x)
        o.append((cx + rx * x, ry * y * k, z + tip * x))
    return o
def boot(col='#1c1e22', acc='#e8e8e8', liner='#2c2f35', zb=.02, straps=2, laces=True, openToe=False, high=.255, base='plast', basecol='#26292e'):
    """Wakeboard boot, toe towards +x, sole at zb + .04. Roomy enough to hide a foot."""
    q = ext([(p[0] * 1.04, p[1] * 1.1) for p in ringfoot(0, .005, .15, .057)], .02, .006, 2, mat=base, col=basecol, at=(0, 0, zb + .01))
    for x, y in ((-.08, .053), (-.08, -.053), (.09, .054), (.09, -.054)): q.add(bolt(.0045, (x, y, zb + .02), kind='dome'))
    z0 = zb + .02; top = high - z0
    # height over the sole, middle, half length, half width, tip. src/render/rider/boots.ts (SHAPE) holds the same numbers and fits them to the rider's leg
    SH = [(0, .005, .146, .054, 0), (.01, .005, .15, .057, 0), (.026, .005, .15, .057, 0), (.031, .005, .146, .0545, 0), (.046, .004, .145, .0545, -.004), (.062, 0, .139, .0535, -.01), (.079, -.013, .122, .051, -.016), (.096, -.03, .1, .048, -.021), (.114, -.046, .081, .0455, -.02), (.132, -.058, .068, .0445, -.013), (.15, -.064, .062, .0445, -.007), (.168, -.066, .061, .045, -.003), (.186, -.066, .061, .046, 0), (.204, -.066, .062, .0475, .003)]
    def sh(h):
        for a, b in zip(SH, SH[1:]):
            if h <= b[0]: t = (h - a[0]) / (b[0] - a[0]); return [lerp(p, r, t) for p, r in zip(a, b)]
        return list(SH[-1])
    rw = [r for r in SH if r[0] < top - .012]; e_ = sh(top)
    R_ = [ringfoot(z0 + r[0], r[1], r[2], r[3], r[4]) for r in rw] + [ringfoot(high, e_[1], e_[2] + .002, e_[3] + .002, .006), ringfoot(high + .005, e_[1], e_[2] - .003, e_[3] - .003, .006), ringfoot(high + .003, e_[1], e_[2] - .01, e_[3] - .01, .006), ringfoot(high - .03, e_[1], e_[2] - .012, e_[3] - .012, .003), ringfoot(z0 + .075, -.05, .06, .036)]
    P_ = [('rubber', '#2a2d32'), ('rubber', '#2a2d32'), ('gel', acc), ('rubber', '#33373d')] + [('vinyl', col)] * (len(rw) - 5) + [('vinyl', col), ('vinyl', liner), ('fabric', liner), ('fabric', liner), ('fabric', liner)]
    sh = rings(R_, P_, 'out', c=(0, 0, .1), ang=50); sh.bm.faces.ensure_lookup_table(); q2 = sh.copy()
    tongue = decal(ext(rrect(.2, .062, .02), .002, 0), sh, (.0, 0, .5), 'z', .004, step=.02).paint('fabric', liner)
    q.add(sh, ext([(p[0], p[1]) for p in ringfoot(0, -.05, .062, .038)], .004, .001, 1, mat='fabric', col=liner, at=(0, 0, z0 + .077))) # inner sole
    bv = BVHTree.FromBMesh(sh.bm)
    if laces:
        F = [math.radians(f) for f in (18, 27, 36, 46, 56, 65)]
        for i, f in enumerate(F):
            q.add(_lay(bv, [(f, -.03), (f, .03)], .003, acc)); q.add([_lay(bv, [(f, -.03 * k), (F[i + 1], .03 * k)], .0026, acc) for k in (-1, 1)] if i < 5 else [])
            for k in (-1, 1): h = _hit(bv, f, .034 * k); q.add(pipe(.005, .0028, .003, seg=10, mat='steel', col='#c9ced2', b=.0008).aim(h[1]).move(*(h[0] + h[1] * .001)))
    for i in range(straps): # bands wrapped over the instep, with a ratchet buckle
        x = (.1, -.03)[i] if laces else (.08, -.02)[i]; zc = z0 + (.03 if x > 0 else .05); lean = 0 if x > 0 else .35; w = .034; rows = []
        for e, o in ((-.5, .0005), (-.5, .0065), (-.25, .0072), (0, .0075), (.25, .0072), (.5, .0065), (.5, .0005)): # follows the hollow of the instep
            r = []
            for k in range(17):
                t = math.radians(lerp(-88, 88, k / 16)); d = V((lean * cos(t), sin(t), cos(t))).normalized(); c = V((x + e * w, 0, zc)); h = bv.ray_cast(c + d * .4, -d); r.append(h[0] + h[1] * o if h[0] else c + d * .06)
            rows.append(r)
        sb = grid_rows(rows, False, True, 'rubber', acc if not laces else '#101114', None, 'out', 40, c=(x, 0, zc)); bmesh.ops.recalc_face_normals(sb.bm, faces=sb.bm.faces); q.add(sb)
        d = V((lean * .7, -.72, .7)).normalized(); h = bv.ray_cast(V((x, 0, zc)) + d * .4, -d)
        if h[0]: q.add(box(w * .95, .036, .01, .003, 2, 'steel', '#c9ced2').add(box(w * .5, .05, .006, .002, 1, 'plast', '#17191d', (0, .004, .007))).aim(h[1]).move(*(h[0] + h[1] * .011)))
    pull = tube(fillet([(-.126, 0, high - .045), (-.142, 0, high - .03), (-.142, 0, high - .002), (-.122, 0, high - .004)], .01), .0045, 6, mat='rubber', col=acc, flat_=1.6); q.add(pull)
    return q
def _hit(bv, f, y): # looking at the instep from the ankle centre, f = angle above the toes
    c = V((-.055, y, .085)); d = V((cos(f), 0, sin(f))); h = bv.ray_cast(c + d * .4, -d); return h if h[0] else (c + d * .08, d)
def _lay(bv, pts, r, col):
    o = [_hit(bv, lerp(pts[0][0], pts[1][0], k / 6), lerp(pts[0][1], pts[1][1], k / 6)) for k in range(7)]
    return tube([h[0] + h[1] * r * 1.2 for h in o], r, 5, mat='fabric', col=col)
def loop(w, h, depth, x=0, y=0, z=0, col='#1a1a1a', t=.006, seg=12, lean=0):
    """Rubber toe strap: an arch across x, `depth` long."""
    rows = []
    for k, (o, d) in enumerate(((0, -.5), (.0, .5), (t, .5), (t, -.5))):
        rows.append([((w / 2 + o) * cos(pi * i / seg), d * depth + lean * sin(pi * i / seg), (h + o) * sin(pi * i / seg)) for i in range(seg + 1)])
    q = grid_rows(rows, False, True, 'rubber', col, None, 'out', 40, c=(0, 0, h * .8)); bmesh.ops.recalc_face_normals(q.bm, faces=q.bm.faces); return q.move(x, y, z)
def horseshoe(w, d, h, y, z, col='#1a1a1a', t=.007):
    path = fillet([(w / 2, d, z), (w / 2, 0, z), (0, -d * .55, z), (-w / 2, 0, z), (-w / 2, d, z)], .05, 6); rows = []
    for o, zz in ((0, 0), (0, h), (t, h), (t, 0)): rows.append([(p.x * (1 + o / w * 2), p.y - (o if p.y < 0 else 0), z + zz * (1 if p.y < d * .6 else .55)) for p in path])
    q = grid_rows(rows, False, True, 'rubber', col, None, 'out', 40); bmesh.ops.recalc_face_normals(q.bm, faces=q.bm.faces); return q.move(0, y, 0)
def fin(h, c, x=0, y=0, col='#c9ced2', mat='steel', t=.006, rake=.35):
    return ext([(-c / 2, 0), (c / 2, 0), (c / 2 - rake * c * .5, -h * .7), (c * .12 - rake * c, -h), (-c * .3 - rake * c, -h * .94), (-c * .5 - rake * c * .1, -h * .35)], t, t * .4, 1, 'yz', mat, col).move(x, y, 0)

# ---------- models
def woodskis():
    m = Model()
    for sd in (-1, 1):
        L, W, T = 1.72, .155, .022; wid = lambda s: (1 if s < .45 else (1 - ((s - .45) / .55) ** 2.4 * .75)) * (.94 if s > -.97 else .9)
        rk = lambda s: .3 * max(0, (s - .55) / .45) ** 1.9
        a = plank(L, W, T, rk, wid, 30, top=('wood', '#a5713e'), bot=('wood', '#8a5b30'), rail=('wood', '#6d4524'), m=4)
        for f in a.bm.faces:
            for l in f.loops: l[a.uv].uv = (l.vert.co.y, l.vert.co.x + (sd * .3))
        # old paint on the shovel, three bands
        a.paint('rust', '#a02a20', lambda f: f.calc_center_median().y > .47 and f.normal.z > -.2 and not .56 < f.calc_center_median().y < .63)
        a.paint('rust', '#d8cda8', lambda f: .56 < f.calc_center_median().y < .63 and f.normal.z > -.2)
        for v in a.bm.verts: # chewed tail
            if v.co.y < -.8: v.co.y += abs(sin(v.co.x * 190 + sd)) * .035
        for i in range(5): a.add(ext([(-.003, 0), (.003, 0), (.0008, -.07 - R.random() * .05)], .004, .0008, 1, mat='wood', col='#d9b57e').move((i - 2) * .027, -.8, T * .5).rot(x=0))
        a.add(box(W * .9, .28, .012, .004, 2, 'wood', '#7b4f29', (0, .01, T + .006), along=1), box(.09, .27, .006, .002, 1, 'rubber', '#3a2a22', (0, .01, T + .016)))
        a.add(loop(.115, .085, .085, 0, .09, T + .012, '#46302a', lean=-.02), horseshoe(.09, .07, .05, -.095, T + .012, '#46302a'))
        for y in (.055, .125): a.add([box(.012, .02, .02, .003, 1, 'rust', '#8a8f92', (x, y, T + .014)) for x in (-.066, .066)])
        for y in (-.115, .13): a.add([bolt(.005, (x, y, T + .013), mat='rust', col='#777777', kind='dome') for x in (-.05, .05)])
        a.add(fin(.055, .17, 0, -.7, '#7b4f29', 'wood', .014, .2))
        if sd < 0: # rope repair
            for i in range(5): a.add(tube([(x_ * (W / 2 + .004) if abs(x_) == 1 else 0, .32 + i * .011, z_) for x_, z_ in ((-1, .011), (-1, T + .003), (1, T + .003), (1, .011), (1, -.004), (-1, -.004))], .0055, 6, True, 'fabric', '#cdb98c'))
        else: a.add(box(W + .006, .07, T + .007, .003, 1, 'plast', '#a9adb0', (0, .34, T / 2)).rot(z=3))
        m.add('base', a.move(sd * .15, .02, .012))
    return m
def slalom():
    m = Model(); wid = lambda s: (1 - max(0, s) ** 3.2) ** .5 * lerp(.72, 1, smooth(-1, .1, s)) * (1 if s > -.97 else .93)
    b = plank(1.72, .172, .024, lambda s: .13 * max(0, (s - .1) / .9) ** 2.2 + .015 * max(0, (-s - .5) * 2) ** 2, wid, 36, conc=.0, chan=-.004, m=8)
    m.add('base', b); m.add('boot0', boot('#17191d', '#ffffff', zb=.022, high=.232).rot(z=90).move(0, .145, 0))
    m.add('base', box(.12, .27, .008, .003, 1, 'rubber', '#202226', (0, -.2, .028)), loop(.115, .09, .095, 0, -.13, .03, '#1a1c20', .008, lean=-.03), loop(.118, .094, .03, 0, -.12, .031, '#e8e8e8', .008, lean=-.03))
    m.add('base', fin(.075, .2, 0, -.74, '#cfd4d8', 'steel', .004, .25), box(.03, .19, .008, .002, 1, 'plast', '#101114', (0, -.74, -.002)))
    for y in (-.315, -.09): m.add('base', [bolt(.0045, (x, y, .032), kind='dome') for x in (-.045, .045)])
    return m
def trickskis():
    m = Model()
    for sd in (-1, 1):
        b = plank(1.06, .235, .02, rock(.07, .055, 2.6, .35), twin(.42, 4.5), 30, rail=('gel', '#f4f4f2'), m=6)
        m.add('base', b.move(sd * .14, 0, 0)); m.add(f'boot{(sd + 1) // 2}', boot('#23262b', '#f2f2f0', straps=1, high=.2).rot(z=90 - sd * 4).move(sd * .14, 0, 0))
    # skis may not overlap: narrow the pair slightly
    return m
def kneeboard():
    m = Model(); wid = lambda s: (1 - abs(s) ** 3.1) ** .5 * lerp(.9, 1, smooth(-1, .2, s))
    b = plank(1.28, .56, .062, lambda s: .1 * max(0, (s - .15) / .85) ** 2 + .02 * max(0, (-s - .4) / .6) ** 2, wid, 36, chan=.008, m=10, rail=('gel', '#f1f1ee'), edge=.5); m.add('base', b)
    # foam pad with two knee wells
    rows = []; nx, ny = 26, 26
    for j in range(ny + 1):
        r = []; v = j / ny * 2 - 1
        for i in range(nx + 1):
            u = i / nx * 2 - 1; x, y = u * .238 * (1 - .8 * abs(v) ** 5) ** .5, v * .42 - .06; e = max(abs(u), abs(v)); z = .0665 + .031 * (1 - smooth(.86, 1, e))
            for kx in (-.12, .12): z += -.03 * math.exp(-(((x - kx) / .075) ** 4 + ((y - .05) / .17) ** 4))
            z += .03 * smooth(.45, .95, -v) * (1 - smooth(.86, 1, e)); r.append((x, y, z))
        rows.append(r)
    pad = grid_rows(rows, mat='rubber', col='#23272d', to='up', ang=60); m.add('base', pad)
    ringp = [V((q.x, q.y, .067)) for q in ring([(.238 * (1 - .8 * abs(v) ** 5) ** .5, v * .42 - .06, 0) for v in [i / 14 - 1 for i in range(29)]])]; m.add('base', tube(ringp, .007, 6, True, 'rubber', '#ff5a1f'))
    # wide thigh strap standing in an arch, padded, with a hook-and-loop tab
    st = loop(.5, .25, .085, 0, .02, .055, '#17191d', .006, 20, -.03); pd = loop(.4, .23, .1, 0, .02, .062, '#30353c', .016, 18, -.03); m.add('base', st, pd, loop(.512, .262, .035, 0, .02, .055, '#ff5a1f', .003, 20, -.03))
    for sx in (-1, 1): m.add('base', box(.05, .1, .02, .005, 2, 'plast', '#101114', (sx * .257, .02, .064)), [bolt(.006, (sx * .257, .02 + dy, .076)) for dy in (-.03, .03)])
    m.add('base', box(.07, .035, .014, .005, 2, 'plast', '#101114', (0, .5, .078)), tube(fillet([(-.03, .5, .08), (-.03, .53, .11), (.03, .53, .11), (.03, .5, .08)], .015), .006, 8, mat='steel'))
    return m
def fins4(m, y, h=.035, x=.13, col='#16181c', dz=.02):
    for sx in (-1, 1):
        for sy in (-1, 1): m.add('base', fin(h, .1, sx * x, sy * y, col, 'plast', .007, .3 * sy).move(0, 0, dz))
def beginnerboard():
    m = Model(); b = plank(1.4, .44, .024, rock(.062), twin(.5, 3), 36, chan=.004, rail=('gel', '#f4f3ee')); m.add('base', b); fins4(m, .5, .04)
    for sy in (-1, 1): m.add(f'boot{(1 - sy) // 2}', boot('#3a4048', '#f3b52b', '#1e2126', zb=.022, straps=2, laces=False, high=.218).rot(z=sy * 9).move(0, sy * .28, 0))
    for sy in (-1, 1): m.add('base', [bolt(.0045, (x, sy * (.28 + d), .031), kind='dome') for x in (-.02, .02) for d in (-.095, .095)])
    return m
def wakeskate():
    m = Model(); b = plank(1.07, .41, .017, rock(.055, None, 2.2, .3), twin(.45, 3.4), 34, conc=-.008, top=('rubber', '#1d1f22'), rail=('wood', '#d9a868'), bot=('graphic', '#ffffff'), m=10); m.add('base', b)
    lo = b.copy(); bmesh.ops.delete(lo.bm, geom=[f for f in lo.bm.faces if f.normal.z < .5], context='FACES')
    for y in (-.36, .36): m.add('base', decal(ext(rrect(.24, .012, .005), .002, 0), b, (0, y, .3), 'z', .003).paint('gel', '#f0f0ea'))
    m.add('base', decal(ext([(0, .06), (.05, -.03), (.018, -.02), (0, -.055), (-.018, -.02), (-.05, -.03)], .002, 0), b, (0, 0, .3), 'z', .003, step=.04).paint('gel', '#ff5a1f'))
    for y in (-.27, .27): m.add('base', [bolt(.0045, (x, y + d, .0265 - .008 * (1 - (x / .2) ** 2) * 0 - .003), kind='dome') for x in (-.04, .04) for d in (-.04, .04)])
    fins4(m, .37, .026, .115); return m
def proboard():
    m = Model(); b = plank(1.39, .425, .019, rock(.072, None, 2.1, .18), twin(.46, 3.2), 40, chan=.008, top=('graphic', '#ffffff'), rail=('carbon', '#24262a'), m=10); m.add('base', b)
    for sy in (-1, 1):
        m.add(f'boot{(1 - sy) // 2}', boot('#121316', '#f4f4f2', '#3a0f0a', zb=.017, straps=1, high=.24, base='carbon', basecol='#26282c').rot(z=sy * 12).move(0, sy * .29, 0))
        m.add('base', [bolt(.0045, (x, sy * (.29 + d), .021), kind='dome') for x in (-.02, .02) for d in (-.092, .092)])
        m.add('base', [fin(.034, .16, sx * .13, sy * .47, '#121316', 'carbon', .012, .1 * sy).move(0, 0, .03) for sx in (-1, 1)])
    return m
def barefoot():
    m = Model()
    for sd in (-1, 1): # left on the dock: worn flip-flops (garage display only)
        o = [(x * .052 + (.008 * sd if y > 0 else 0), y * .14) for x, y in [(p[0], p[1]) for p in circle(1, 26)]]; o = [(x * (1 + .18 * smooth(-.05, .12, y)) * (1 - .1 * smooth(.02, -.06, y) * 0), y) for x, y in o]
        a = ext(o, .012, .004, 2, mat='rubber', col='#2f6fb0').move(0, 0, .006); a.add(ext([(x * .97, y * .985) for x, y in o], .008, .003, 2, mat='rubber', col='#f2efe6').move(0, 0, .015))
        for sx in (-1, 1): a.add(tube(spline([(0, .085, .018), (sx * .018, .06, .045), (sx * .04, .01, .05), (sx * .05, -.035, .018)], 10), .0055, 7, mat='rubber', col='#ff5a1f', flat_=1.7))
        m.add('base', a.rot(z=sd * 7).move(sd * .1, sd * .02, 0))
    return m
def foilset(m, mast, ch, span, wc, tail, col, matl='carbon', swp=.1, ycol='#d3d7da', fus=.62, y0=-.1, dih=-.03, fuse_r=.016):
    z = -mast; m.add('base', strut([(0.004, y0, ch * 1.12), (-.1, y0, ch), (z + .05, y0, ch * .92), (z, y0, ch * .95)], matl, col, 8, .13), ext(rrect(.09, .2, .02), .012, .003, 2, mat='steel', col='#2a2d31', at=(0, y0, -.004)))
    m.add('base', [bolt(.005, (sx * .033, y0 + sy * .08, -.011), (0, 0, -1), kind='dome') for sx in (-1, 1) for sy in (-1, 1)])
    m.add('base', rev([(0, -fus * .52), (fuse_r * .5, -fus * .5), (fuse_r * .85, -fus * .38), (fuse_r, -fus * .1), (fuse_r * 1.15, fus * .3), (fuse_r * .9, fus * .45), (0, fus * .5)], 16, 'y', matl, col).move(0, y0 + .02, z))
    def w(span, c, y, tip, zz, camb, sw, d):
        st = []
        for i in range(17):
            t = i / 8 - 1; a = abs(t); e = (1 - a**2.6) ** .5; st.append((t * span / 2, y - sw * a**2, zz + d * a**2.2, max(.006, c * (tip + (1 - tip) * e)), 1.5 - a * 2))
        return wing(st, matl, col, 8, camb, .11)
    m.add('base', w(span, wc, y0 + fus * .38, .12, z, .03, swp, dih), w(tail, wc * .52, y0 - fus * .45, .15, z + .012, -.01, swp * .4, .02))
    m.add('base', [bolt(.0045, (0, y0 + fus * .38 + d, z + fuse_r * 1.05), kind='dome') for d in (-.03, .03)])
    return m
def hydrofoil():
    m = Model(); wid = lambda s: (1 - abs(s) ** 3) ** .5 * lerp(.86, 1, smooth(-1, -.1, s)); b = plank(1.36, .5, .055, lambda s: .07 * max(0, (s - .3) / .7) ** 2 + .02 * max(0, (-s - .6) / .4) ** 2, wid, 34, conc=0, rail=('gel', '#f2f4f4'), edge=.55, m=8); m.add('base', b)
    m.add('base', decal(ext(rrect(.36, .82, .06, 5), .002, 0), b, (0, -.03, .4), 'z', .008, skirt=True).paint('deck', '#5c656e'), decal(ext(rrect(.37, .83, .06, 5), .002, 0), b, (0, -.03, .4), 'z', .003).paint('rubber', '#2b3036'))
    for y in (.26, -.26): m.add('base', loop(.2, .1, .07, 0, 0, 0, '#17191d', .008).rot(z=90).move(.0, y, .058), [box(.03, .085, .012, .003, 1, 'plast', '#17191d', (x, y, .064)) for x in (-.105, .105)])
    foilset(m, .78, .125, .86, .2, .42, '#d5dade', 'steel', .12); m.add('base', tube(spline([(0, .63, .15), (0, .66, .17), (0, .69, .16)], 5), .006, 6, mat='fabric', col='#ff5a1f')); return m
def racefoil():
    m = Model(); wid = lambda s: (1 - max(0, s) ** 2.2) ** .62 * lerp(.62, 1, smooth(-1, -.05, s)); b = plank(1.3, .43, .06, lambda s: .05 * max(0, (s - .3) / .7) ** 2, wid, 36, rail=('carbon', '#4a4e55'), bot=('carbon', '#3c4046'), edge=.5, m=8); m.add('base', b)
    m.add('base', decal(ext([(-.15, -.42), (.15, -.42), (.165, .1), (.06, .4), (-.06, .4), (-.165, .1)], .002, 0), b, (0, -.05, .4), 'z', .007, skirt=True).paint('rubber', '#1b1d20'))
    for y in (.26, -.26): m.add('base', loop(.19, .1, .06, 0, 0, 0, '#ff5a1f', .007).rot(z=90 + (8 if y > 0 else -8)).move(0, y, .06))
    foilset(m, .96, .105, 1.12, .125, .36, '#3a3e44', 'carbon', .2, fus=.7, dih=-.05, fuse_r=.013)
    for sx in (-1, 1): m.add('base', ext([(-.05, 0), (.05, 0), (.0, .05), (-.055, .055)], .004, .001, 1, 'yz', 'carbon', '#4a4e55').move(sx * .555, .02, -1.02))
    return m
def jetfoil():
    m = Model(); wid = lambda s: (1 - max(0, s) ** 3) ** .55 * lerp(.88, 1, smooth(-1, -.3, s)) * (1 if s > -.98 else .95); b = plank(1.5, .54, .088, lambda s: .07 * max(0, (s - .3) / .7) ** 2, wid, 34, rail=('gel', '#23262b'), bot=('gel', '#17191d'), edge=.5, m=8); m.add('base', b)
    m.add('base', decal(ext(rrect(.32, .9, .05, 5), .002, 0), b, (0, .0, .4), 'z', .012, skirt=True).paint('deck', '#3a4048'), decal(ext(rrect(.335, .915, .05, 5), .002, 0), b, (0, 0, .4), 'z', .004).paint('lens', '#19c8ff'))
    # battery hatch, latch, charge lights
    m.add('base', box(.2, .16, .014, .005, 2, 'carbon', '#666a70', (0, -.57, .092)), box(.05, .02, .012, .003, 2, 'steel', '#c9ced2', (0, -.635, .098)), [box(.018, .008, .004, .001, 1, 'lens', '#35ff8a', (x * .024, -.51, .1)) for x in (-2, -1, 0, 1, 2)])
    for sx in (-1, 1): # side intakes feeding tail thrusters
        d = rev([(.0, .21), (.02, .2), (.044, .16), (.055, .04), (.05, -.13), (.041, -.2), (.034, -.2), (.03, -.1), (0, -.1)], 20, 'y', 'gel', '#e9ebec'); d.paint('chrome', '#b9a68c', lambda f: f.calc_center_median().y < -.13); d.move(sx * .285, -.5, .06); m.add('base', d, box(.05, .22, .03, .008, 2, 'gel', '#23262b', (sx * .25, -.48, .055)))
        m.add('base', cyl(.028, .01, 'y', 0, 16, mat='lens', col='#4fd8ff', at=(sx * .285, -.605, .06)), pipe(.058, .05, .012, 'y', 20, mat='chrome', col='#d8dadd').move(sx * .285, -.42, .06))
        m.add('base', [box(.004, .012, .05, .001, 1, 'plast', '#0c0d0f', (sx * .272, .1 - i * .03, .045)).rot(x=0) for i in range(5)])
    foilset(m, .8, .13, .92, .185, .44, '#5a5f66', 'carbon', .13)
    # ducted jet at the mast foot
    m.add('base', pipe(.058, .05, .13, 'y', 28, mat='gel', col='#e9ebec').move(0, -.36, -.8), rev([(0, .1), (.018, .07), (.022, 0), (.014, -.06), (0, -.08)], 14, 'y', 'chrome', '#d8dadd').move(0, -.36, -.8), [box(.004, .05, .1, .001, 1, 'steel', '#c9ced2', (0, -.33, -.8)).move(0, .36 - .36, 0) if a == 0 else box(.1, .05, .004, .001, 1, 'steel', '#c9ced2', (0, -.33, -.8)) for a in (0, 1)], torus(.054, .004, 28, 6, 'y', mat='lens', col='#19c8ff').move(0, -.426, -.8))
    m.add('prop', prop(.047, 5, 'steel', '#e0e2e4', .014, 25), pivot=None); 
    for p_ in m.nodes['prop']: p_.move(0, -.39, -.8)
    m.piv['prop'] = V((0, -.39, -.8)); return m
def hoverboard():
    m = Model(); wid = lambda s: (1 - abs(s) ** 4) ** .5 * lerp(1, .86, math.exp(-(s / .35) ** 2)); b = plank(1.12, .36, .062, rock(.05, None, 2.2, .45), wid, 38, conc=.004, top=('graphic', '#ffffff'), bot=('gel', '#14161a'), rail=('chrome', '#c9ced6'), edge=.5, m=8); b.move(0, 0, .024); m.add('base', b)
    for sy in (-1, 1): # grip pads and the two lift rings
        m.add('base', decal(ext([(q.x, q.y) for q in fillet([(-.13, -.12), (.13, -.12), (.115, .13), (-.115, .13)], .035, 5, True)], .002, 0), b, (0, sy * .25, .4), 'z', .005, skirt=True).paint('rubber', '#17191d'))
        c = (0, sy * .33, .012); m.add('base', torus(.118, .02, 40, 10, mat='chrome', col='#dfe3e8').scale(1, 1, .7).move(*c), torus(.092, .009, 40, 8, mat='lens', col='#20e0ff').move(0, sy * .33, .008), cyl(.07, .02, 'z', .006, 28, mat='steel', col='#666c74', at=(0, sy * .33, .012)), cyl(.03, .008, 'z', .002, 20, mat='lens', col='#20e0ff', at=(0, sy * .33, .0)))
        m.add('base', [box(.05, .006, .012, .002, 1, 'plast', '#0c0d0f', (.045, 0, -.001)).rot(z=a * 45).move(0, sy * .33, 0) for a in range(8)])
    for sx in (-1, 1): m.add('base', tube([(x, y, .06) for x, y in [(sx * (.36 / 2 * wid(s) + .0015), s * .56) for s in [i / 12 * 1.5 - .75 for i in range(13)]]], .0045, 6, mat='lens', col='#20e0ff'))
    m.add('base', cyl(.02, .006, 'z', .002, 20, mat='lens', col='#ff3d8a', at=(0, 0, .088)), pipe(.028, .021, .008, seg=22, mat='chrome', col='#dfe3e8').move(0, 0, .087)); return m

ALL = [woodskis, slalom, trickskis, kneeboard, beginnerboard, wakeskate, proboard, barefoot, hydrofoil, racefoil, jetfoil, hoverboard]
ids = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
reset()
for f in ALL:
    if not ids or f.__name__ in ids: f().export(f'rides/{f.__name__}.glb', ao_dist=.3)
