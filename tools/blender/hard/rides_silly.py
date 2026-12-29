# The rides nobody should be riding. blender ... --python rides_silly.py -- [ids]
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from kit import *
R = random.Random(11)

def runner(x, y0, y1, z, w, t, rise, bend, col, stripe, edge='#aeb4b8'):
    """A real ski to glide on: tip swept up in a curve, round nose and tail, crowned deck with a stripe, steel edges. z is the underside."""
    S_ = [(-1, .3), (-.99, .62), (-.9, .84), (-.42, .98), (-.34, 1), (.34, 1), (.42, .98), (.9, .84), (.99, .62), (1, .3), (.96, .06), (.3, 0), (0, .07), (-.3, 0), (-.96, .06)]; ya = y1 - bend; ys = [y0 + w * .5 * k for k in (0, .06, .2, .45, .75, 1)] + [lerp(y0 + w * .5, ya, k / 3) for k in (1, 2, 3)] + [lerp(ya, y1, 1 - (1 - k / 16) ** 1.35) for k in range(1, 17)]
    zf = lambda y: z + rise * max(0, (y - ya) / bend) ** 1.9; C_ = []
    for i, y in enumerate(ys):
        d = V((0, zf(y + .004) - zf(y - .004), .0)); d = V((0, .008, d.y)).normalized(); up = V((0, -d.z, d.y)); e = min(1, (y - y0) / (w * .5)); f = min(1, (y1 - y) / (w * .75)); hw = w / 2 * math.sqrt(max(0, 1 - (1 - e) ** 2)) ** .8 * math.sqrt(max(0, 1 - (1 - f) ** 2)); th = t * min(1, .35 + 2.2 * min(e, 1), .5 + f)
        C_.append([V((x + a * hw, y, zf(y))) + up * (b * th if hw > 1e-6 else th * .4) for a, b in S_])
    sk = grid_rows([[c[j] for c in C_] for j in range(len(S_))], loop=True, mat='gel', col=col, to='out', c=(x, (y0 + y1) / 2, z + t / 2), ang=42, paints=[('steel', edge), None, None, None, ('gel', stripe), None, None, None, ('steel', edge), None, None, None, None, None, ('steel', edge)])
    bmesh.ops.remove_doubles(sk.bm, verts=sk.bm.verts, dist=1e-5); bmesh.ops.dissolve_degenerate(sk.bm, edges=sk.bm.edges, dist=1e-6); bmesh.ops.recalc_face_normals(sk.bm, faces=sk.bm.faces); return sk

def pillow(sx, sy, sz, r, puff, col, pipe, seed, crease=.007):
    """Seat or back cushion with real creases: pulled in at the corners, folds fanning out from them, piping on both edges."""
    p = cushion(sx, sy, sz, r=r, puff=puff, mat='fabric', col=col, n=4).smooth_sub(1); h = (sx / 2, sy / 2, sz / 2)
    def w(q):
        big = max(range(3), key=lambda k: abs(q[k]) / h[k]); a, b = [k for k in range(3) if k != big]; cx = abs(q[a]) / h[a]; cy = abs(q[b]) / h[b]; an = math.atan2(h[b] - abs(q[b]), h[a] - abs(q[a]) + 1e-4)
        d = crease * (sin(an * 11 + seed * 1.7 + q[a] * 4) * smooth(.35, .8, max(cx, cy)) * smooth(1.0, .82, max(cx, cy)) * smooth(.3, .75, min(cx, cy)) + .7 * sin(q[a] * 13 + q[b] * 9 + seed) * smooth(.9, .3, max(cx, cy)) * sin(q[b] * 7 + seed * 2)); o = V(q); o[big] += math.copysign(d, q[big]); return o
    p.warp(w); p.add([tube([V((x, y, sg * (sz / 2 - r * .3))) for x, y in rrect(sx - .004, sy - .004, r * .9, 5)], .0075, 6, True, 'vinyl', pipe) for sg in (-1, 1)]); return p
def panel_(w, h, bulge, seams, seed, col, nx=30, nz=12, sag=0):
    """Stretched upholstery in the xz plane, looking to -y: swells between the seams, small pulls along every edge."""
    ed = [-w / 2] + list(seams) + [w / 2]
    def y(x, z):
        a, b = next((a, b) for a, b in zip(ed, ed[1:]) if x <= b + 1e-6); u = (x - a) / (b - a); v = z / h + .5; e = min(u, 1 - u); f = min(v, 1 - v)
        pull = .0035 * sin(z * 74 + seed + a * 9) * smooth(.16, .02, e) + .0045 * sin(x * 58 + seed * 3) * smooth(.2, .02, f); return -(bulge * (max(0, 4 * u * (1 - u)) * max(0, 4 * v * (1 - v))) ** .55 + pull + .004 * sin(x * 9 + z * 14 + seed) * smooth(0, .2, min(e, f)))
    xs = sorted(set([-w / 2 + w * i / nx for i in range(nx + 1)] + [q + d for q in seams for d in (-.012, 0, .012)])); return grid_rows([[(x, y(x, z), z) for x in xs] for z in [-h / 2 + h * j / nz for j in range(nz + 1)]], mat='fabric', col=col, to=(0, -1, 0), ang=70)
def nails(pts, d, gap=.037, r=.0078):
    """A row of brass tacks along a line; d = the way they look."""
    P_ = [V(q) for q in pts]; out = []
    for a, b in zip(P_, P_[1:]):
        k = max(1, round((b - a).length / gap)); out += [rev([(r, 0), (r * .8, r * .42), (0, r * .62)], 7, 'z', 'steel', '#c9a05a').aim(d).move(*a.lerp(b, (i + .5) / k)) for i in range(k)]
    return out
def weather(parts, wet=.17, dry=.4):
    """Cloth that spends its life in spray: soaked dark hem, sun-bleached tops, rubbed edges."""
    for p in flat(parts):
        fi = SURF.index('fabric')
        for f in p.bm.faces:
            if f.material_index != fi: continue
            for l in f.loops:
                q = l.vert.co; n = l.vert.normal; h = q.z + .035 * sin(q.x * 11 + q.y * 7) + .02 * sin(q.x * 29 - q.y * 17); k = lerp(.42, 1, smooth(wet, dry, h)) * (1 + .22 * max(0, n.z) * smooth(.45, .75, q.z)) * (1 + .05 * sin(q.x * 5 + 1) * sin(q.z * 6 + q.y * 5)); c = l[p.cl]; l[p.cl] = (min(1, c[0] * k), min(1, c[1] * k), min(1, c[2] * k), c[3])

def couch():
    m = Model(); W = 1.86; F = '#ffffff'  # tinted fabric comes through the vinyl/fabric colour below
    c1, c2, pp = '#a34a33', '#94402b', '#5c2417'
    fb = lambda *a, **k: cushion(*a, mat='fabric', **{'col': c1, 'pipe_col': pp, **k})
    m.add('base', box(W - .16, .78, .12, .02, 2, 'fabric', c2, (0, -.02, .19)), box(W - .1, .8, .05, .012, 2, 'wood', '#4a2c18', (0, -.02, .115), along=0))
    for x in (-.41, .41): m.add('base', pillow(.79, .74, .17, .055, .03, c1, pp, x * 9).move(x, .03, .325))
    for x in (-.41, .41): m.add('base', pillow(.8, .5, .2, .07, .035, c1, pp, 3 + x * 7).rot(x=90).rot(x=-13).move(x, -.33, .62))
    # back: a padded frame, its outside stretched over three fields with piped seams and a line of brass tacks
    m.add('base', fb(W - .1, .16, .72, r=.06, puff=.01, pipe_col=None, col=c2).rot(x=-10).move(0, -.45, .5))
    bk = [panel_(W - .2, .62, .026, (-.29, .29), 2, c1), [tube([(x, -.004 - .003 * sin(z * 20), z) for z in [-.31 + .062 * i for i in range(11)]], .0075, 6, mat='vinyl', col=pp) for x in (-.29, .29)], tube([(x, -.004, z) for x, z in rrect(W - .19, .63, .03, 4)], .0085, 6, True, 'vinyl', pp), nails([(-W / 2 + .115, -.006, -.29), (-W / 2 + .115, -.006, .29)], (0, -1, 0)), nails([(W / 2 - .115, -.006, -.29), (W / 2 - .115, -.006, .29)], (0, -1, 0)), nails([(-W / 2 + .13, -.006, -.295), (W / 2 - .13, -.006, -.295)], (0, -1, 0))]
    m.add('base', [q.move(0, -.083, 0).rot(x=-10).move(0, -.45, .5) for q in flat(bk)])
    for sx in (-1, 1): # rolled arms with pleated fronts
        m.add('base', fb(.19, .85, .34, r=.03, puff=.0, pipe_col=None, col=c2, at=(sx * .87, -.01, .3)))
        ro = lambda y, a: .115 * (1 - .32 * smooth(.385, .435, abs(y)) ** 2) + .0028 * sin(y * 34 + 2.2 * sin(a * 2 + sx)) * smooth(-.6, .3, sin(a)) - .004 * smooth(.9, 1, sin(a)) * cos(y * 5) + .002 * sin(a * 5 + y * 9)
        m.add('base', grid_rows([[(sx * .885 + ro(y, a) * cos(a), y - .01, .52 + ro(y, a) * sin(a)) for a in [tau * i / 24 for i in range(24)]] for y in [-.435, -.43, -.415, -.4] + [lerp(-.38, .38, i / 18) for i in range(19)] + [.4, .415, .43, .435]], True, mat='fabric', col=c1, to='out', c=(sx * .885, 0, .52), ang=70, capa=True, capb=True))
        am = [panel_(.78, .27, .016, (), 5 + sx, c1, 16, 7), tube([(x, -.003, z) for x, z in rrect(.79, .28, .02, 3)], .007, 6, True, 'vinyl', pp), nails([(-.375, -.005, -.12), (.375, -.005, -.12)], (0, -1, 0)), nails([(-.375, -.005, -.1), (-.375, -.005, .12)], (0, -1, 0)), nails([(.375, -.005, -.1), (.375, -.005, .12)], (0, -1, 0))]
        m.add('base', [q.rot(z=sx * 90).move(sx * .967, -.01, .285) for q in flat(am)])
        m.add('base', torus(.1, .008, 26, 6, 'y', mat='vinyl', col=pp).move(sx * .885, .422, .52), ball(.016, 10, 6, 'metal' if False else 'steel', '#b9954a', (sx * .885, .43, .52)))
        for k in range(8): a = tau * k / 8; m.add('base', tube([(sx * .885 + .018 * cos(a), .43, .52 + .018 * sin(a)), (sx * .885 + .09 * cos(a), .427, .52 + .09 * sin(a))], .004, 5, mat='fabric', col=pp))
        for y in (-.36, .34): m.add('base', rev([(0, 0), (.028, 0), (.032, .012), (.022, .03), (.042, .07), (.034, .1), (.05, .11), (0, .11)], 16, 'z', 'wood', '#5a3319').move(sx * .82, y, -.005))
    for x in (-.6, -.2, .2, .6): m.add('base', [ball(.015, 8, 5, 'fabric', pp, (x, -.35 - .0, .0), (1, .5, 1)).move(0, 0, .74) for _ in ()])
    # cushions, throw, remote, popcorn, drink in the arm
    m.add('base', cushion(.4, .13, .4, r=.05, puff=.06, mat='fabric', col='#d9a93a', pipe_col='#f1e4c0').rot(x=-22, z=12).rot(y=8).move(-.62, -.14, .63), cushion(.34, .12, .34, r=.05, puff=.055, mat='fabric', col='#2f6f73', pipe_col='#e9dcc0').rot(x=-26, y=-14, z=-10).move(.6, -.12, .6))
    rows = [[(-.7 + .5 * i / 12 + .012 * sin(j), y, z + .006 * sin(i * 1.9 + j * .5)) for i in range(13)] for j, (y, z) in enumerate([(-.62, .5), (-.6, .7), (-.585, .86), (-.54, .9), (-.46, .9), (-.42, .82), (-.385, .7)])]
    m.add('base', grid_rows(rows, mat='fabric', col='#e6dcc4', to=(0, -.4, 1), ang=80, paints=[('fabric', '#e6dcc4'), ('fabric', '#2f6f73'), ('fabric', '#e6dcc4'), ('fabric', '#d9a93a'), ('fabric', '#e6dcc4'), ('fabric', '#2f6f73')]).solid(.012))
    rem = box(.045, .17, .02, .007, 3, 'plast', '#17191d'); rem.add([cyl(.005, .004, 'z', .001, 8, mat='rubber', col='#d0d3d6', at=(x * .012, y * .016 - .02, .011)) for x in (-1, 0, 1) for y in range(-2, 4)], cyl(.007, .005, 'z', .001, 10, mat='rubber', col='#d8302a', at=(.012, .07, .011))); m.add('base', rem.rot(z=24).move(.06, .22, .43))
    b = rev([(0, .005), (.052, 0), (.07, .16), (.074, .16), (.07, .152), (.055, .12), (0, .12)], 20, 'z', 'gel', '#f2efe6'); 
    b.paint(None, '#c22a26', lambda f: int((math.atan2(f.calc_center_median().y, f.calc_center_median().x) + pi) / tau * 20) % 2 == 0 and f.calc_center_median().z < .159); b.add([ball(.014, 6, 4, 'fabric', '#f3e3ad', (R.uniform(-.045, .045), R.uniform(-.045, .045), .15 + R.uniform(0, .022)), (1, 1.2, .9)) for _ in range(26)]); m.add('base', b.move(-.885, .14, .632))
    m.add('base', cyl(.052, .012, 'z', .003, 20, mat='wood', col='#5a3319', at=(.885, .16, .641)), cyl(.032, .115, 'z', .008, 20, mat='steel', col='#d23a30', at=(.885, .16, .704)), cyl(.026, .004, 'z', .001, 18, mat='steel', col='#d8dadd', at=(.885, .16, .763)), torus(.005, .002, 10, 5, mat='steel').move(.885, .17, .767))
    m.add('base', nails([(-.76, .372, .21), (.76, .372, .21)], (0, 1, 0))); weather(m.nodes['base'])
    # skis bolted underneath: how it glides
    for sx in (-1, 1):
        m.add('base', runner(sx * .62, -.64, .67, -.045, .17, .024, .1, .3, '#e9e4d6', '#2f6f73'))
        for y in (-.3, .27): m.add('base', box(.1, .13, .008, .003, 2, 'steel', '#aeb4b8', (sx * .62, y, -.018)), box(.12, .15, .008, .003, 2, 'steel', '#aeb4b8', (sx * .62, y, .087)), [cyl(.013, .1, 'z', .002, 12, mat='steel', col='#aeb4b8', at=(sx * .62, y + q, .034)) for q in (-.03, .03)], [bolt(.007, (sx * .62 + a, y + b, -.014)) for a in (-.036, .036) for b in (-.05, .05)])
    return m

def shark():
    m = Model(); B, W_, D = '#ffffff', '#e4e7e4', '#1a1d21'
    # body rings: y, half width, top, bottom
    ST = [(1.72, .05, .4, .33), (1.6, .13, .47, .27), (1.4, .22, .545, .2), (1.1, .3, .61, .13), (.7, .36, .655, .085), (.25, .375, .66, .07), (-.25, .35, .64, .09), (-.7, .28, .6, .15), (-1.05, .19, .545, .23), (-1.3, .12, .5, .3)]
    n = 28
    def body(y): return [curve1([(-a[0], a[k]) for a in ST], -y) for k in (1, 2, 3)]
    ys = sorted({round(lerp(1.72, -1.3, i / 40), 4) for i in range(41)}, reverse=True)
    def rg(y, s=1, o=0):
        w, t, b = body(y); c = lerp(b, t, .5); h = (t - b) / 2; r = []
        for i in range(n):
            a = tau * i / n; x = sin(a); z = cos(a); e = 2.25; r.append(((w * s + o) * math.copysign(abs(x) ** (2 / e), x), y, c + (h * s + o) * math.copysign(abs(z) ** (2 / e), z)))
        return r
    grooves = {ys[i] for i in (11, 20, 28, 35)}; rows, pn = [], []
    for y in ys:
        rows.append(rg(y)); pn.append(None)
        if y in grooves: rows += [rg(y - .004, 1, -.007), rg(y - .014, 1, -.007), rg(y - .018)]; pn += [('plast', D)] * 3
    hull_ = grid_rows(rows, True, mat='tint', col=B, capa=('tint', B), capb=('plast', D), ang=40, paints=pn, to='out')
    # pale belly along a wavy edge, mouth opening dark
    for f in hull_.bm.faces:
        c = f.calc_center_median(); w, t, b = body(c.y)
        if SURF[f.material_index] == 'tint' and c.z < lerp(b, t, .4 + .03 * sin(c.y * 9)): 
            f.material_index = SURF.index('gel'); [l.__setitem__(hull_.cl, (*lin(W_), 1)) for l in f.loops]
    # cut the mouth out from below
    hull_.cut(ext([(1.85, .27), (1.22, .345), (1.12, .3), (1.16, .0), (1.85, .0)], .9, 0, 1, 'yz', 'skin', '#6e2630')); m.add('base', hull_)
    bv = BVHTree.FromBMesh(hull_.bm)
    def on(y, z, sx=1): h = bv.ray_cast(V((sx * 2, y, z)), V((-sx, 0, 0))); return h
    def tooth(p, d, s=1): return rev([(0, .052 * s), (.006 * s, .036 * s), (.017 * s, .004), (.018 * s, 0), (0, 0)], 4, 'z', 'gel', '#f7f5ea').scale(1.15, .55, 1).aim(d).move(*p)
    for i in range(15): # upper teeth follow the jaw line
        t = i / 14 * 2 - 1; y = 1.62 - .44 * abs(t) ** 1.7; w = body(y)[0] * .86; x = math.copysign(min(w, .06 + .3 * abs(t) ** .8), t) if abs(t) > .02 else 0; z = lerp(.345, .29, clamp((y - 1.22) / .5)) + .012; m.add('base', tooth((x, y, z), (t * .15, .1, -1), 1.15))
    # jaw: scoop with its own teeth, hinge at (0, 1.16, .3)
    jr = []
    for i in range(13):
        a = pi * i / 12 - pi / 2; jr.append((sin(a), cos(a)))
    def jl(s, z, y0=1.14, L=.5): return [(x * .245 * s, y0 + max(0, y) ** .8 * L * (.5 + .5 * s), z) for x, y in jr]
    jaw = grid_rows([jl(.55, .165), jl(.85, .175), jl(1, .21), jl(1.02, .25), jl(.98, .262), jl(.88, .258), jl(.8, .225), jl(.3, .215)], paints=[('gel', W_)] * 3 + [('skin', '#8a3540')] * 4, mat='gel', col=W_, to='out', c=(0, 1.35, .21), capa=('gel', W_), capb=('skin', '#a8404c'), ang=50); bmesh.ops.recalc_face_normals(jaw.bm, faces=jaw.bm.faces)
    m.add('jaw', jaw, pivot=(0, 1.16, .3)); m.add('jaw', ball(.1, 14, 8, 'skin', '#b8505c', (0, 1.36, .222), (1, 1.7, .22)))
    for i in range(13): t = i / 12 * 2 - 1; a = t * 1.35; m.add('jaw', tooth((sin(a) * .228, 1.15 + cos(a) ** .8 * .465, .25), (sin(a) * .25, .12, 1), .95))
    for sx in (-1, 1):
        m.add('jaw', box(.03, .2, .055, .01, 2, 'steel', '#8f979c', (sx * .235, 1.2, .265)).rot(x=0)); m.add('base', cyl(.05, .05, 'x', .008, 20, mat='steel', col='#aeb6bb', at=(sx * .305, 1.16, .3)), bolt(.018, (sx * .33, 1.16, .3), (sx, 0, 0), 'steel', '#6d7478'))
        m.add('base', tube([(sx * .25, .95, .17), (sx * .225, 1.22, .2)], .016, 10, mat='steel', col='#6d7478'), tube([(sx * .238, 1.08, .186), (sx * .222, 1.245, .2045)], .009, 10, mat='chrome', col='#e4e8ea'))
        # eyes: riveted ring, glass, angry lid
        h = on(1.33, .485, sx); p, nn = h[0], h[1]; e = pipe(.05, .036, .022, seg=22, mat='steel', col='#c9ced2').add(ball(.04, 16, 8, 'lens', '#ff3b1e', (0, 0, -.012), (1, 1, .5)), ball(.017, 10, 6, 'plast', '#050506', (0, 0, .004), (1, 1, .6)), [bolt(.0045, (.043 * cos(k), .043 * sin(k), .011), kind='dome') for k in [tau * j / 8 for j in range(8)]]).aim(nn).move(*p); m.add('base', e)
        m.add('base', box(.03, .14, .016, .005, 2, 'tint', B).rot(x=-14, z=sx * -8).move(p.x + sx * .012, p.y - .005, p.z + .043))
        for i in range(4): # gills with inner glow
            y = .93 - i * .075; h = [on(y - .02 * k, .27 + .055 * k, sx) for k in range(5)]; pts = [q[0] + q[1] * .004 for q in h if q[0]]; m.add('base', tube(pts, [.004, .011, .013, .011, .004][:len(pts)], 6, mat='plast', col=D), tube([q + V((sx * .009, .008, 0)) for q in pts[1:-1]], .003, 5, mat='lens', col='#ff5a1f'))
        for i in range(24): # rivets by the panel seams
            y = [ys[11], ys[20], ys[28]][i % 3]; z = .16 + (i // 3) * .04; h = on(y - .045, z, sx)
            if h[0]: m.add('base', bolt(.0065, h[0], h[1], 'steel', '#aeb6bb', 'dome'))
        # pectoral fins: plates on hinges
        f = wing([(0, .0, 0, .46, 0), (.2, -.07, -.03, .37, 0), (.42, -.19, -.085, .22, 0), (.55, -.29, -.125, .07, 0)], 'tint', B, 7, 0, .11); 
        if sx < 0: f = f.mirrored()
        m.add('base', f.move(sx * .33, .55, .2), box(.05, .3, .05, .01, 2, 'steel', '#8f979c', (sx * .345, .55, .2)))
    # dorsal fin behind the saddle, with bite taken out
    dz = ext(fillet([(-.98, .5), (-.38, .5), (-.44, .7), (-.62, .93), (-.8, 1.08), (-.87, 1.06), (-.84, .9), (-.89, .82), (-.86, .72)], .03, 4, True), .05, .02, 3, 'yz', 'tint', B); m.add('base', dz, box(.09, .62, .03, .01, 2, 'steel', '#8f979c', (0, -.67, .612)).rot(x=0), [bolt(.008, (sx * .034, -.42 - i * .1, .628), kind='hex') for sx in (-1, 1) for i in range(6)])
    # saddle, handlebar, foot pegs, exhausts
    s = cushion(.34, .62, .09, r=.04, puff=.02, pleats=7, axis='y', col='#23262b', pipe_col='#ff5a1f').warp(lambda p: (p.x * (1 - .25 * smooth(.0, .3, p.y)), p.y, p.z + .5 * max(0, -p.y - .1) ** 1.6 - .28 * abs(p.x) ** 1.5)); m.add('base', s.move(0, -.03, .672))
    m.add('base', tube([(0, .52, .64), (0, .46, .93)], .024, 12, mat='steel', col='#aeb6bb'), tube(fillet([(-.33, .34, .98), (-.2, .45, .96), (.2, .45, .96), (.33, .34, .98)], .07), .014, 10, mat='chrome', col='#e4e8ea'), [cyl(.021, .13, 'y', .006, 14, mat='rubber', col='#17191d').rot(z=sx * 50).move(sx * .295, .37, .973) for sx in (-1, 1)], gauge(.05).rot(x=50).move(0, .44, 1.0), box(.09, .06, .03, .008, 2, 'plast', '#17191d', (0, .46, .97)))
    for sx in (-1, 1): m.add('base', cyl(.018, .16, 'x', .004, 12, mat='rubber', col='#17191d', at=(sx * .42, .1, .26)), torus(.022, .005, 12, 6, 'x', mat='steel').move(sx * .5, .1, .26), rev([(.03, 0), (.045, -.02), (.05, -.2), (.044, -.2), (.04, -.04), (0, -.04)], 18, 'y', 'chrome', '#c9b79a').move(sx * .2, -.95, .47))
    # tail: three armoured segments ending in the fin; swings about x = 0, y = -1.28
    m.piv['tail'] = V((0, -1.28, .4)); m.add('tail', ball(.105, 18, 10, 'steel', '#8f979c', (0, -1.3, .4), (1, .9, 1)))
    for i, (y, r) in enumerate(((-1.42, .1), (-1.56, .078), (-1.69, .06))): m.add('tail', rev([(r * .7, -.066), (r, -.06), (r * 1.13, .05), (r * 1.05, .06), (r * .7, .055)], 20, 'y', 'tint', B).scale(.9, 1, 1.15).move(0, y, .4 + i * .008), torus(r * .84, .008, 20, 6, 'y', mat='rubber', col=D).scale(.9, 1, 1.15).move(0, y - .068, .4))
    m.add('tail', ext(fillet([(-1.66, .44), (-1.82, .6), (-2.02, .9), (-2.12, .93), (-2.02, .68), (-1.95, .42), (-1.99, .24), (-2.09, .06), (-2.0, .07), (-1.82, .24), (-1.66, .36)], .025, 4, True), .042, .017, 3, 'yz', 'tint', B), [bolt(.008, (sx * .022, -1.8 - k * .06, .47 + k * .05), (sx, 0, 0)) for sx in (-1, 1) for k in range(3)])
    # hydro skids under the belly
    for sx in (-1, 1): m.add('base', ext(fillet([(-.75, -.03), (.75, -.03), (.98, .08), (.96, .1), (.74, 0), (-.75, 0)], .06, 5, True), .1, .005, 2, 'yz', 'steel', '#aeb6bb', at=(sx * .2, 0, 0)), [tube([(sx * .2, y, 0), (sx * .19, y, .13)], .018, 8, mat='steel', col='#6d7478') for y in (-.45, .5)])
    for sd in ('x', '-x'): m.add('base', decal(text('CHOMPER', .12, shear=.2), hull_, (3, .12, .5), sd, .004, flip=sd == '-x', step=.05).paint('gel', '#f7f5ea'))
    return m

def piano():
    m = Model(); K = '#0a0a0c'; G_ = '#d9ad55'
    # plan outline of a grand: keys at the back (toward the camera), tail forward. x right, bass side = left when seated facing forward
    side = [(.74, -.62), (.74, -.1), (.73, .12), (.62, .38), (.42, .58), (.26, .8), (.05, 1.02), (-.3, 1.1), (-.58, 1.02), (-.72, .8), (-.74, .5), (-.74, -.62)]
    pl = [(p.x, p.y) for p in spline([(x, y, 0) for x, y in side[1:-1]], 44)]; out = [(.74, -.62)] + pl + [(-.74, -.62)]
    def ringz(o, z, s=0): c = (0, .15); return [(x - (x - c[0]) * s / max(.2, math.hypot(x - c[0], y - c[1])), y - (y - c[1]) * s / max(.2, math.hypot(x - c[0], y - c[1])), z) for x, y in o]
    wall = grid_rows([ringz(out, .62), ringz(out, .625, -.006)] + [ringz(out, z, -.006) for z in (.664, .684, .72, .77, .82, .87, .894, .912)] + [ringz(out, .955, -.006), ringz(out, .962), ringz(out, .962, .03), ringz(out, .955, .036), ringz(out, .84, .036)], True, mat='gel', col=K, to='out', ang=40, paints=None); m.add('base', wall)
    m.add('base', ext(out, .03, .006, 2, mat='gel', col=K, at=(0, 0, .625)), ext([(x * .95, .15 + (y - .15) * .955) for x, y in out], .012, .002, 1, mat='wood', col='#c98f4a', at=(0, 0, .82), along=1))
    # mouldings round the case, inlaid line between them
    def mould(z, pr): m.add('base', grid_rows([ringz(out, z + h, -.006 - d) for h, d in pr], True, mat='gel', col=K, to='out', ang=38))
    mould(.622, [(0, -.002), (0, .016), (.006, .021), (.014, .021), (.02, .014), (.024, .013), (.03, .008), (.034, .0), (.036, -.002)]); mould(.918, [(0, -.002), (.002, .002), (.008, .009), (.014, .011), (.02, .009), (.024, .012), (.032, .017), (.04, .017), (.043, .012), (.044, -.004)])
    for z in (.678, .898): m.add('base', grid_rows([ringz(out, z + h, -.006 - d) for h, d in ((0, 0), (.0008, .0014), (.0032, .0014), (.004, 0))], True, mat='steel', col=G_, to='out', ang=50))
    # gold plate with holes, ribs, strings, dampers, tuning pins
    pl2 = ext([(x * .92, .15 + (y - .15) * .92) for x, y in out], .016, .006, 2, mat='steel', col=G_)
    for x, y, r in ((-.42, .5, .1), (-.12, .62, .1), (.18, .42, .1), (.45, .2, .07), (-.45, .82, .05), (.0, .87, .045)): pl2.cut(cyl(r, .1, 'z', 0, 24, mat='steel', col='#8a6a2c', at=(x, y, 0)))
    m.add('base', pl2.move(0, 0, .862), [tube([(x0, -.36, .885), (x1, y1, .885)], .013, 7, mat='steel', col=G_, flat_=1) for x0, x1, y1 in ((-.55, -.62, .8), (-.2, -.32, .98), (.12, .08, .88), (.42, .4, .45))])
    for i in range(44): t = i / 43; x = lerp(-.62, .64, t); ye = curve1([(0, .92), (.35, .92), (.7, .5), (1, .1)], t); m.add('base', tube([(x, -.38, .9), (lerp(x, x * .8, .5), ye, .9)], .0022 + .002 * (1 - t) ** 2, 4, caps=False, mat='chrome' if t > .3 else 'steel', col='#dfe3e6' if t > .3 else '#b87a42'))
    m.add('base', box(1.3, .035, .03, .006, 2, 'wood', '#7a4a22', (0, -.08, .925), along=0), [cyl(.006, .035, 'z', .001, 6, mat='steel', col='#c9ced2', at=(lerp(-.62, .62, i / 27), -.45 + .035 * (i % 3), .89)) for i in range(28)])
    # keyboard: cheeks, slip, name board, 24 keys (14 white + 10 black, C to B twice)
    m.add('base', box(1.48, .4, .05, .008, 2, 'gel', K, (0, -.82, .645)), [box(.17, .4, .19, .02, 3, 'gel', K, (sx * .655, -.82, .75)) for sx in (-1, 1)], [rev([(0, .5), (.06, .5), (.075, .46), (.075, 0), (0, 0)], 4) for _ in ()], box(1.14, .025, .06, .006, 2, 'gel', K, (0, -1.012, .69)), box(1.14, .02, .14, .004, 1, 'gel', K, (0, -.632, .8)), box(1.14, .012, .012, .003, 1, 'fabric', '#a3202a', (0, -.645, .752)))
    for sx in (-1, 1): # cheeks with sunk fields, a lock in the slip
        for q, w_, h_ in ((lambda u, v: (sx * .742, -.82 + u, .752 + v), .31, .11), (lambda u, v: (sx * .655 + u, -1.022, .752 + v), .1, .11)): m.add('base', tube([q(u, v) for u, v in rrect(w_, h_, .012, 3)], .0045, 6, True, 'gel', K), tube([q(u, v) for u, v in rrect(w_ - .022, h_ - .022, .008, 2)], .0016, 5, True, 'steel', G_))
    m.add('base', cyl(.011, .004, 'y', .001, 14, mat='steel', col=G_, at=(0, -1.026, .69)), box(.003, .003, .01, 0, 1, 'rubber', '#050505', (0, -1.029, .688)), tube([(-.735, -1.0, .674), (-.735, -1.018, .674), (.735, -1.018, .674), (.735, -1.0, .674)], .006, 6, mat='gel', col=K))
    m.add('base', text('von Plonk', .062, .003, shear=.12).rot(x=90).move(0, -.644, .81).paint('chrome', G_))
    ww = 1.13 / 14; wi = 0; idx = 0
    for o in range(2):
        for s in range(12):
            y0 = -.65; node = f'key{idx}'; idx += 1
            if s in (1, 3, 6, 8, 10): x = -.565 + wi * ww; k = ext([(-.035, 0), (-.13, 0), (-.142, -.012), (-.142, -.02), (0, -.02), (0, 0)][::-1], .042, .004, 2, 'yz', 'gel', '#101013').move(x, y0 - .02, .775).warp(lambda p: p)
            else:
                x = -.565 + (wi + .5) * ww; wi += 1; k = box(ww - .003, .335, .026, .004, 2, 'gel', '#f6f2e4', (x, y0 - .17, .74)); k.add(box(ww - .004, .003, .034, .001, 1, 'gel', '#e9e2cc', (x, y0 - .337, .733)))
            m.add(node, k, pivot=(x, y0 + .02, .74))
    # lid: front part shut (you stand on it), back part propped open on the bass side
    fr = [(x, y) for x, y in out if y < .12]; yk = .115
    front = ext([(.755, -.64), (.755, yk), (-.755, yk), (-.755, -.64)], .022, .008, 3, mat='gel', col=K, at=(0, 0, .972)); m.add('base', front, box(1.2, .55, .006, .002, 1, 'rubber', '#1b1c1f', (0, -.24, .985)), [tube(rr_, .0035, 5, True, 'steel', G_) for rr_ in ([V((x, y - .24, .988)) for x, y in rrect(1.21, .56, .02, 3)],)])
    back = [(.75, yk + .008)] + [(x * 1.02, .15 + (y - .15) * 1.015) for x, y in pl if y > yk + .01] + [(-.755, yk + .008)]; lid = ext(back, .022, .008, 3, mat='gel', col=K).add(ext([(x * .94, .15 + (y - .12) * .94) for x, y in back], .003, .001, 1, mat='wood', col='#5a2c18', at=(0, 0, -.0125)))
    cx, cy = -.08, .5; nb = [V((x, y, 0)) for x, y in back]; nb = [a.lerp(b, i / max(1, round((b - a).length / .09))) for a, b in zip(nb, nb[1:] + nb[:1]) for i in range(max(1, round((b - a).length / .09)))]
    lid.add(grid_rows([[(cx + (q.x - cx) * k, cy + (q.y - cy) * k, .0117) for q in nb] for k in (.985, .95, .88, .75, .55, .3, .02)], True, mat='gel', col=K, to='up', ang=30))  # inner points, so shade at the hinges stays there
    ho = V((-.755, 0, .972)); lid.move(.755, 0, 0).rot(y=-36).move(*ho); m.add('base', lid, [[cyl(.0085, .034, 'y', .001, 10, mat='steel', col=G_, at=(-.759, y + d, .968)) for d in (-.036, 0, .036)] + [box(.003, .112, .034, .001, 1, 'steel', G_, (-.7535, y, .945)), box(.036, .112, .003, .001, 1, 'steel', G_, (-.737, y, .9855)).move(.759, 0, -.968).rot(y=-36).move(-.759, 0, .968)] + [ball(.004, 8, 5, 'steel', '#a37c34', (-.7555, y + d, z), (.5, 1, 1)) for d in (-.04, 0, .04) for z in (.94, .95)] for y in (.2, .5, .8)], [box(.03, .04, .004, .001, 1, 'steel', G_, (sx * .45, .112, .984)) for sx in (-1, 1)], tube([(.52, .3, .955), (.32, .3, 1.69)], .011, 8, mat='gel', col=K))
    # turned legs with brass casters, pedal lyre
    for x, y in ((-.6, -.72), (.6, -.72), (-.28, .8)): m.add('base', rev([(0, .62), (.085, .62), (.085, .56), (.06, .545), (.072, .5), (.066, .46), (.04, .2), (.046, .16), (.036, .13), (.04, .1), (0, .1)], 20, 'z', 'gel', K).move(x, y, 0), box(.2, .2, .03, .008, 2, 'gel', K, (x, y, .612)), torus(.071, .004, 20, 6, mat='steel', col=G_).move(x, y, .5), torus(.044, .0035, 16, 6, mat='steel', col=G_).move(x, y, .16), cyl(.034, .022, 'x', .005, 18, mat='steel', col=G_, at=(x, y - .012, .036)), box(.05, .03, .07, .008, 2, 'steel', G_, (x, y, .08)))
    m.add('base', [tube([(sx * .1, -.42, .62), (sx * .12, -.44, .4), (sx * .06, -.46, .16)], [.018, .02, .014], 10, mat='gel', col=K) for sx in (-1, 1)], box(.28, .1, .06, .012, 2, 'gel', K, (0, -.46, .14)), [ext([(-.014, 0), (.014, 0), (.02, -.13), (0, -.15), (-.02, -.13)], .008, .003, 2, 'xy', 'steel', G_, at=(x, -.5, .13)) for x in (-.07, 0, .07)])
    for sx in (-1, 1): m.add('base', runner(sx * .5, -.97, 1.13, -.035, .16, .026, .115, .38, '#7a1424', '#e0b45c'))
    m.add('base', box(1.1, .07, .03, .006, 1, 'gel', '#7a1424', (0, .8, .0)), box(1.1, .07, .03, .006, 1, 'gel', '#7a1424', (0, -.72, .0))); return m

def bathtub():
    m = Model(); n = 40; E = '#f7f5ef'; G_ = '#e0b45c'
    def ov(w, l, z, e=2.3, back=0): return [(w * math.copysign(abs(cos(a)) ** (2 / e), cos(a)), l * math.copysign(abs(sin(a)) ** (2 / e), sin(a)), z + back * max(0, -sin(a)) ** 2) for a in [tau * i / n for i in range(n)]]
    bk = .16; T = [(.2, .5, .14, 0), (.27, .62, .16, 0), (.32, .7, .24, .01), (.355, .765, .4, .05), (.375, .8, .56, .13), (.382, .81, .585, bk), (.4, .83, .595, bk), (.415, .845, .61, bk), (.4, .83, .628, bk), (.375, .8, .62, bk), (.35, .775, .57, .14), (.32, .73, .4, .05), (.27, .64, .28, 0), (.16, .45, .25, 0)]
    m.add('base', grid_rows([ov(w, l, z, back=b) for w, l, z, b in T], True, paints=[('tint', '#ffffff')] * 5 + [('gel', E)] * 8, mat='gel', col=E, to='out', ang=60, capa=('tint', '#ffffff'), capb=('gel', E), c=(0, 0, -3)))
    m.add('base', tube([(x, y, z) for x, y, z in [(p[0] * 1.0, p[1], p[2]) for p in ov(.385, .815, .575, back=bk)]], .006, 6, True, 'steel', G_))
    # bubbles: a froth bed with foam hills, body space left open in the middle
    fr = []
    for i in range(19): t = i / 18; fr.append([(x, y, z + .013 * sin(x * 21 + y * 6) * sin(y * 15 + 1) + .006 * sin(x * 47 + y * 29) * sin(y * 41 - x * 13) + .05 * math.exp(-((y - .5) / .2) ** 2)) for x, y, z in ov(.355 * (1 - t) + .002, .78 * (1 - t) + .002, .49, 2.2, .04)])
    m.add('base', grid_rows(fr, True, mat='gel', col='#eef7fb', to='up', ang=80, capb=True))
    for i in range(120):
        a = R.uniform(0, tau); k = R.uniform(.55, .97) ** .5; x, y = .35 * k * cos(a), .77 * k * sin(a)
        if abs(x) < .2 and -.45 < y < .35: continue
        r = R.uniform(.014, .05) * (1.25 if y > .3 else 1); m.add('base', ball(r, 14 if r > .03 else 10, 8 if r > .03 else 6, 'gel', '#f6fbfd', (x * .95, y * .96, .5 + (.05 if y > .35 else 0) + r * .4 + (.04 if y < -.5 else 0)), (1, 1, .85)))
    # lion-paw feet
    for sx in (-1, 1):
        for sy in (-1, 1):
            f = tube(spline([(.0, 0, .2), (.05, 0, .15), (.045, 0, .07), (.02, 0, .03)], 9), [.055, .045, .032, .036, .042, .046, .046, .042, .03], 12, mat='steel', col=G_); f.add([ball(.019, 10, 6, 'steel', G_, (.045 + .012 * (k == 0), k * .026, .018), (1.5, 1, .9)) for k in (-1, 0, 1)], ball(.05, 14, 8, 'steel', G_, (.0, 0, .2), (.6, 1.3, 1)))
            m.add('base', f.rot(z=math.degrees(math.atan2(sy * .8, sx))).move(sx * .22, sy * .5, 0))
    # taps, shower column with a proper rose at the nose
    y = .86; m.add('base', [tube(fillet([(sx * .09, y - .02, .2), (sx * .09, y + .03, .3), (sx * .09, y + .03, .72)], .05, 7), .0155, 10, mat='steel', col=G_) for sx in (-1, 1)], tube([(-.13, y + .03, .72), (.13, y + .03, .72)], .02, 12, mat='steel', col=G_), tube(fillet([(0, y + .03, .72), (0, y + .03, .84), (0, y - .15, .86), (0, y - .17, .76)], .06, 6), .017, 12, mat='steel', col=G_))
    for sx in (-1, 1):
        for k in range(4): m.add('base', tube([(sx * .09, y + .03, .775), (sx * .09 + .042 * cos(k * pi / 2 + .4), y + .03 + .042 * sin(k * pi / 2 + .4), .78)], [.008, .006], 7, mat='steel', col=G_), ball(.0095, 8, 5, 'gel', E, (sx * .09 + .046 * cos(k * pi / 2 + .4), y + .03 + .046 * sin(k * pi / 2 + .4), .78)))
        m.add('base', cyl(.016, .06, 'z', .004, 14, mat='steel', col=G_, at=(sx * .09, y + .03, .75)), cyl(.011, .006, 'z', .001, 14, mat='gel', col='#c22a26' if sx < 0 else '#2a5fc2', at=(sx * .09, y + .03, .788)))
    # rubber duck on the front rim, soap rack, brush, towel, crest
    d = ball(.052, 18, 12, 'gel', '#ffc91f', (0, 0, .045), (1, 1.3, .82)); d.warp(lambda p: (p.x, p.y, p.z + 1.6 * max(0, -p.y - .035) * .9)); d.add(ball(.034, 16, 10, 'gel', '#ffc91f', (0, .035, .108)), ball(.018, 10, 6, 'gel', '#ff7a1a', (0, .07, .102), (1, 1.1, .45)), [ball(.0055, 8, 5, 'plast', '#0b0b0d', (sx * .017, .061, .12)) for sx in (-1, 1)], [ball(.028, 10, 6, 'gel', '#f5b810', (sx * .047, -.008, .055), (.3, 1.2, .75)) for sx in (-1, 1)]); m.add('base', d.rot(z=-25).move(.2, .7, .62))
    m.add('base', [cyl(.007, .862, 'x', .002, 10, mat='steel', col=G_, at=(0, yy, .668)) for yy in (.42, .48, .54)], [tube(fillet([(sx * .36, .4, .668), (sx * .43, .4, .672), (sx * .43, .56, .672), (sx * .36, .56, .668)], .02), .006, 7, mat='steel', col=G_) for sx in (-1, 1)], box(.09, .06, .028, .012, 3, 'gel', '#f0a9b8', (-.12, .48, .69)), box(.05, .19, .02, .009, 2, 'wood', '#c08a4a', (.1, .5, .685)).rot(z=72).move(0, 0, 0) if False else box(.17, .045, .02, .009, 2, 'wood', '#c08a4a', (.12, .48, .686)))
    tw = [[(.43 + o, yy + .004 * sin(j * 2), z) for yy in [lerp(-.42, -.12, i / 8) for i in range(9)]] for j, (o, z) in enumerate([(.02, .3), (.024, .45), (.022, .6), (.0, .68), (-.04, .69), (-.085, .65), (-.09, .56)])]; m.add('base', grid_rows(tw, mat='fabric', col='#f3efe4', to=(1, 0, .6), ang=80, paints=[('fabric', '#b01f3c'), ('fabric', '#f3efe4'), None, None, None, None]).solid(.012))
    for sx in (-1, 1): # gold crest on each side
        c = V((sx * .372, .0, .42)); m.add('base', ext([(x * 1, y) for x, y in [(-.05, .06), (0, .075), (.05, .06), (.05, 0), (0, -.07), (-.05, 0)]], .008, .003, 2, 'yz', 'steel', G_).move(*(c + V((sx * .004, 0, 0)))), [ball(.009, 8, 5, 'steel', G_, c + V((0, q, .1 + .012 * (q == 0)))) for q in (-.04, 0, .04)])
    return m

def trolley():
    m = Model(); S = dict(mat='chrome', col='#d4d8dc'); r = .0042
    # basket: narrower at the floor and at the nose. front y=+.52, back y=-.42
    def P_(u, v, h): # u across -1..1, v 0 back .. 1 front, h 0 floor .. 1 rim
        w = lerp(.3, .235, v) * lerp(.84, 1, h); y = lerp(-.4, .5, v) + h * lerp(-.03, .07, v); return V((u * w, y, lerp(.415, .92, h) + .05 * h * (1 - v)))
    for i in range(12): v = i / 11; m.add('base', tube([P_(-1, v, 1), P_(-1, v, 0), P_(1, v, 0), P_(1, v, 1)], r * .8, 5, caps=False, **S))
    for h in (.12, .28, .44, .62, .82): m.add('base', tube(fillet([P_(-1, 0, h), P_(-1, 1, h), P_(1, 1, h), P_(1, 0, h)], .04, 3), r * .85, 5, caps=False, **S))
    for i in range(9): u = -.9 + i * .225; m.add('base', tube([P_(u, 0, 0), P_(u, 1, 0), P_(u, 1, 1)], r * .8, 5, caps=False, **S))
    m.add('base', tube(fillet([P_(-1, 0, 1), P_(-1, 1, 1), P_(1, 1, 1), P_(1, 0, 1)], .06, 5), .009, 8, **S), tube(fillet([P_(-1, 0, 0), P_(-1, 1, 0), P_(1, 1, 0), P_(1, 0, 0)], .04, 5, True), .008, 8, True, **S))
    # deck board you stand on, zip-tied to the basket floor
    m.add('base', ext(rrect(.36, .72, .05), .014, .004, 2, mat='wood', col='#b98a50', at=(0, .03, .426), along=1), box(.3, .6, .004, .001, 1, 'rubber', '#1b1d20', (0, .03, .434)), [tube(fillet([(sx * .17, yy, .435), (sx * .2, yy, .435), (sx * .2, yy, .405), (sx * .17, yy, .405)], .008, 3, True), .003, 5, True, 'plast', '#ff5a1f') for sx in (-1, 1) for yy in (-.2, .26)])
    # hinged back flap with child seat plastic, handle with a red grip and coin lock
    for u in (-.8, -.4, 0, .4, .8): m.add('base', tube([P_(u, 0, 1) + V((0, .01, 0)), P_(u, .06, .15)], r * .8, 5, caps=False, **S))
    m.add('base', box(.34, .012, .2, .005, 2, 'tint', '#ffffff', (0, -.4, .8)).rot(x=0), text('MEGA-MART', .052, .002).rot(x=90).move(0, -.409, .82).paint('gel', '#ffffff'), text('please return', .026, .002).rot(x=90).move(0, -.409, .765).paint('gel', '#ffffff'))
    m.add('base', [tube(fillet([(sx * .25, .36, .13), (sx * .25, -.28, .2), (sx * .27, -.42, .5), (sx * .285, -.56, 1.03), (sx * .25, -.58, 1.05)], .1, 6), .0125, 10, **S) for sx in (-1, 1)], cyl(.018, .52, 'x', .004, 16, mat='tint', col='#ffffff', at=(0, -.58, 1.05)), [cyl(.021, .03, 'x', .004, 16, mat='plast', col='#1b1d20', at=(sx * .25, -.58, 1.05)) for sx in (-1, 1)], box(.05, .045, .06, .008, 2, 'plast', '#1b1d20', (.14, -.585, 1.05)), tube(spline([(.14, -.6, 1.02), (.17, -.63, .93), (.2, -.6, .88), (.24, -.55, .92)], 10), .004, 6, **S))
    # chassis
    m.add('base', tube(fillet([(-.25, -.36, .13), (-.2, .46, .13), (.2, .46, .13), (.25, -.36, .13)], .08, 5), .0125, 10, **S), [tube([(sx * .215, .3, .13), (sx * .2, .34, .41)], .0105, 8, **S) for sx in (-1, 1)], [tube([(-.235, yy, .13), (.235, yy, .13)], .008, 7, **S) for yy in (-.2, .05, .25)], [tube([(x, -.3, .136), (x, .4, .136)], r, 5, caps=False, **S) for x in (-.12, -.04, .04, .12)])
    for i, (x, yy) in enumerate(((.2, .42), (-.2, .42), (.24, -.36), (-.24, -.36))):
        q = [cyl(.058, .026, 'x', .008, 22, mat='rubber', col='#2b2e33'), cyl(.034, .03, 'x', .004, 18, mat='plast', col='#c9ced2'), bolt(.008, (.017, 0, 0), (1, 0, 0)), bolt(.008, (-.017, 0, 0), (-1, 0, 0))] + [box(.004, .034, .085, .002, 1, 'steel', '#aeb4b8', (sx * .021, .008, .035)).rot(x=-14) for sx in (-1, 1)] + [box(.05, .05, .006, .002, 1, 'steel', '#aeb4b8', (0, .018, .078)), cyl(.012, .03, 'z', .002, 10, mat='steel', at=(0, .02, .092))]
        m.add(f'wheel{i}', *[p.move(x, yy, .02) for p in q], pivot=(x, yy + .02, .11))
    # skids, shopping: lettuce, baguette, milk, a wobbling flag
    m.add('base', [runner(sx * .21, -.47, .61, -.055, .12, .021, .11, .28, '#ffd21f', '#23262b') for sx in (-1, 1)])
    m.add('base', tube(spline([(-.2, .42, .47), (-.21, .47, .7), (-.2, .5, 1.02)], 9), [.02, .032, .036, .037, .037, .036, .035, .03, .012], 10, mat='wood', col='#d79a4e'), box(.09, .09, .2, .006, 2, 'gel', '#f3f6f7', (.15, .43, .525)), box(.092, .092, .06, .006, 1, 'gel', '#2f6fc2', (.15, .43, .5)), ext([(-.045, 0), (.045, 0), (0, .06)], .088, .004, 1, 'yz', 'gel', '#f3f6f7', at=(.15, .43, .625)))
    m.add('base', [ball(.055 - i * .004, 9, 6, 'fabric', ['#6fae3c', '#8cc653', '#5b9a30'][i % 3], (R.uniform(-.035, .035), .43 + R.uniform(-.03, .03), .49 + R.uniform(-.02, .03)), (1, 1, .8)) for i in range(7)])
    m.add('base', tube([(-.29, -.44, .9), (-.31, -.52, 1.75)], [.006, .003], 6, mat='plast', col='#f0f0ea'), ext([(0, 0), (-.3, .06), (0, .14)], .004, .001, 1, 'yz', 'fabric', '#ff5a1f').move(-.309, -.515, 1.6)); return m

def saucer():
    m = Model(); H = '#c4ccd6'; n = 48
    prof = [(.16, .0), (.3, .004), (.34, .02), (.46, .05), (.78, .112), (.86, .128), (.885, .142), (.89, .155), (.885, .168), (.86, .18), (.6, .225), (.592, .221), (.584, .221), (.576, .229), (.42, .252), (.38, .256), (.372, .268), (.36, .27)]
    pn = [('metal' if False else 'steel', '#7f8a96')] * 3 + [('tint', '#ffffff')] + [('chrome', H)] * 5 + [('tint', '#ffffff')] + [('plast', '#15181c')] * 3 + [('tint', '#ffffff')] + [('chrome', H)] * 4
    m.add('base', rev(prof, n, 'z', 'chrome', H, 30, paints=pn))
    m.add('base', cyl(.362, .02, 'z', .004, n, mat='rubber', col='#23272d', at=(0, 0, .272)), [torus(R_, .004, 40, 5, mat='lens', col='#6dffb8').move(0, 0, .2835) for R_ in (.34, .12)], [box(.05, .16, .008, .003, 1, 'rubber', '#3a4048', (sx * .18, y, .284)) for sx in (-1, 1) for y in (-.05,)], [box(.13, .29, .018, .006, 2, 'rubber', '#30353c', (sx * .18, 0, .288)) for sx in (-1, 1)])
    for i in range(24):
        a = tau * i / 24; c, s = cos(a), sin(a); m.add('base', ball(.024, 12, 7, 'lens', ['#6dffb8', '#ff5ad0', '#ffd23e'][i % 3], (.82 * c, .82 * s, .188), (1, 1, .8)), torus(.026, .005, 14, 5, mat='chrome', col=H).move(.82 * c, .82 * s, .187))
        if i % 2 == 0: m.add('base', box(.2, .008, .004, .001, 1, 'plast', '#15181c', (.7, 0, .2095)).rot(y=9.8).rot(z=math.degrees(a) + 7.5), bolt(.007, (.63 * c, .63 * s, .2205), (0, 0, 1), 'steel', '#8f9aa6', 'dome'))
    # underside: lift ring, three glowing pods, landing feet
    m.add('base', torus(.25, .022, 44, 8, mat='lens', col='#6dffb8').move(0, 0, .006), rev([(0, -.03), (.09, -.024), (.13, .0), (.16, .01)], 28, 'z', 'lens', '#b8ffe0'))
    for i in range(3): a = tau * i / 3 + .5; c, s = cos(a), sin(a); m.add('base', ball(.1, 20, 10, 'steel', '#8f9aa6', (.56 * c, .56 * s, .07), (1, 1, .55)), ball(.066, 18, 8, 'lens', '#ff5ad0', (.56 * c, .56 * s, .03), (1, 1, .45)), torus(.07, .008, 24, 6, mat='chrome', col=H).move(.56 * c, .56 * s, .025))
    # half dome windshield, control stick with one big button, antennae, alien licence plate
    dome = grid_rows([[(.44 * cos(e) * sin(a), .44 * cos(e) * cos(a) , .262 + .46 * sin(e)) for a in [lerp(-1.25, 1.25, i / 22) for i in range(23)]] for e in [lerp(0, .95, j / 9) for j in range(10)]], mat='glass', col='#a8ffe0', to='out', c=(0, 0, .2), ang=80); m.add('base', dome, tube([(.44 * cos(.95) * sin(a), .44 * cos(.95) * cos(a), .262 + .46 * sin(.95)) for a in [lerp(-1.25, 1.25, i / 22) for i in range(23)]], .009, 7, mat='chrome', col=H), [tube([(.44 * cos(e) * sin(sx * 1.25), .44 * cos(e) * cos(1.25), .262 + .46 * sin(e)) for e in [lerp(0, .95, j / 9) for j in range(10)]], .009, 7, mat='chrome', col=H) for sx in (-1, 1)], tube([(.44 * sin(a), .44 * cos(a), .264) for a in [lerp(-1.25, 1.25, i / 22) for i in range(23)]], .012, 7, mat='chrome', col=H))
    m.add('base', rev([(.05, .28), (.036, .3), (.018, .34), (.014, .6), (0, .6)], 16, 'z', 'chrome', H).move(0, .3, 0), ball(.036, 16, 10, 'lens', '#ff3b3b', (0, .3, .62)), torus(.034, .006, 18, 6, mat='chrome', col=H).move(0, .3, .605))
    for sx in (-1, 1): m.add('base', tube(spline([(sx * .5, -.5, .22), (sx * .55, -.56, .42), (sx * .52, -.6, .6), (sx * .6, -.62, .72)], 12), [.01, .009, .008, .008, .007, .007, .006, .006, .005, .005, .004, .004], 7, mat='chrome', col=H), ball(.028, 12, 8, 'lens', '#6dffb8', (sx * .6, -.62, .735)))
    m.add('base', box(.28, .008, .085, .004, 1, 'gel', '#f3f1e6', (0, -.872, .2)).rot(x=0), text('NOT MINE', .046, .003).rot(x=90).move(0, -.878, .2).paint('gel', '#3a2a78')); [p.scale(1, 1, 1.35) for p in flat(m.nodes['base'])]; return m

ALL = [couch, shark, piano, bathtub, trolley, saucer]
ids = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
reset()
for f in ALL:
    if not ids or f.__name__ in ids:
        try: f().export(f'rides/{f.__name__}.glb', ao_dist=.4)
        except Exception as e: import traceback; print('Error in', f.__name__); print(traceback.format_exc())
