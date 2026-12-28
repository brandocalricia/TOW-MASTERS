# Parts the fibreglass boats share.
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from kit import *
Y_STERN = -3.1
WHITE, BLK, SS = '#eef0ee', '#15171a', '#dfe3e6'

def line(y0, y1, w, z0, z1, s0=.45, p=2., zs=.5, zp=2., tr=.94, n=12):
    """Long line stern -> stem. w half beam, z0 height aft, z1 at the stem, s0 where it starts to close, p how full the bow is, tr transom share."""
    o = []
    for i in range(n):
        s = 1 - (1 - i / (n - 1)) ** 1.35; x = w * (1 - max(0, (s - s0) / (1 - s0)) ** p) * lerp(tr, 1, smooth(0, .3, s)); o.append((x, lerp(y0, y1, s), z0 + (z1 - z0) * max(0, (s - zs) / (1 - zs)) ** zp))
    o[-1] = (0, *o[-1][1:]); return o
def zat(L, y): # height of a sampled line at y
    for a, b in zip(L, L[1:]):
        if a.y <= y <= b.y: return lerp(a.z, b.z, (y - a.y) / max(1e-6, b.y - a.y))
    return L[0].z if y < L[0].y else L[-1].z
def xat(L, y):
    for a, b in zip(L, L[1:]):
        if a.y <= y <= b.y: return lerp(a.x, b.x, (y - a.y) / max(1e-6, b.y - a.y))
    return L[0].x if y < L[0].y else 0
def fit(p, bv, gap=.035):
    """Pull a part (or list of points) inside the hull so nothing pokes through the bottom."""
    def f(q):
        q = V(q); sg = -1 if q.x < 0 else 1
        for _ in range(40):
            h = bv.ray_cast(V((4, q.y, q.z)), V((-1, 0, 0)))
            if h[0] and h[0].x > gap + .02: q.x = sg * min(abs(q.x), h[0].x - gap); return q
            q.y -= .04
        return q
    return [f(q) for q in p] if isinstance(p, list) else p.warp(f)
def tuck(o, bv, z, gap=.04):
    """Outline (x, y) of a part standing on the floor, narrowed and shortened so it stays inside the hull at height z."""
    def wide(y): h = bv.ray_cast(V((4, y, z)), V((-1, 0, 0))); return h[0].x if h[0] else 0
    top = y1 = max(p[1] for p in o); y0 = min(p[1] for p in o)
    while y1 > y0 + .1 and wide(y1) < .24: y1 -= .01
    k = (y1 - y0) / (top - y0); q = [(p[0], y0 + (p[1] - y0) * k) for p in o]; return [(math.copysign(min(abs(x), wide(y) - gap), x), y) for x, y in q]
def topside(m, h, S, coam, crown=.05, deck=('gel', WHITE), lip=('gel', WHITE), liner=('gel', '#d9dcda'), zf=.12, slope=.06, k=5, floormat=('deck', '#9a8a70'), rows=None, rail=('rubber', BLK), coamz=0):
    """Deck from the sheer to the cockpit edge, inner liner and floor. coam: half outline (x, y) stern -> bow."""
    bv = m.bv = BVHTree.FromBMesh(h.bm); n = len(S); C = [V((max(0, p.x), p.y, zat(S, p.y) + crown + coamz)) for p in spline([(x, y, 0) for x, y in coam], n)]; C[-1].x = 0 if coam[-1][0] == 0 else C[-1].x
    d = rings(between(ring(S), ring(C), k, crown * .35) + [ring(C)], rows or [deck] * k, 'up'); d.skin = 'hull'; m.add('base', d)
    l1 = [p + V((0, 0, .018)) for p in C]; l2 = [V((max(0, p.x - .02), lerp(p.y, sum(q.y for q in C) / n, .012), p.z + .018)) for p in C]; cy = sum(q.y for q in C) / n
    def inside(q): # pull a ring inside the hull: shorten it where the bow is too narrow, then narrow it. Corners keep their order, so it cannot fold
        def wide(y, z): h = bv.ray_cast(V((4, y, z)), V((-1, 0, 0))); return h[0].x if h[0] else 0
        top, y1 = q[-1].y, q[-1].y
        while y1 > cy + .2 and wide(y1, q[-1].z) < .17: y1 -= .01
        k_ = (y1 - cy) / max(1e-6, top - cy); r = [V((p.x, cy + (p.y - cy) * k_ if p.y > cy else p.y, p.z)) for p in q]; r = [V((min(p.x, max(0, (wide(p.y, p.z) or 9) - .035)), p.y, p.z)) for p in r]
        def under(p): h = bv.ray_cast(V((p.x + .002, p.y, -3)), V((0, 0, 1))); return h[0].z if h[0] else -9
        return [V((p.x, p.y, max(p.z, under(p) + .03))) for p in r]
    dn = [[V((max(0, p.x - .025 - slope * t), lerp(p.y, cy, .015 + .04 * t), lerp(p.z, zf, t))) for p in C] for t in (.02, .3, .6, .9, 1)]; dn = dn[:1] + [inside(q) for q in dn[1:]]
    m.add('base', rings([ring(C), ring(l1), ring(l2)] + [ring(q) for q in dn], [lip, lip] + [liner] * 5, 'in', c=(0, cy, zf + .5)), floor(dn[-1], 10, mat=floormat[0], col=floormat[1]))
    lid(m, [p + V((0, 0, .004)) for p in C])
    if rail:
        g = [p + V((.012, 0, 0)) for p in S]; edge = [] # bright strip on the outer face of the rubber, following the curve round the bow
        for i, p in enumerate(g): t = g[min(i + 1, n - 1)] - g[max(i - 1, 0)]; e = V((t.y, -t.x, 0)).normalized() if i < n - 1 else V((0, 1, 0)); edge.append(p + e * .0165)
        m.add('base', tube([V((-p.x, p.y, p.z)) for p in g] + list(reversed(g))[1:], .02, 8, mat=rail[0], col=rail[1]), tube([V((-p.x, p.y, p.z)) for p in edge] + list(reversed(edge))[1:], .008, 6, mat='chrome', col=SS))
    return d, C
def screen(path, h, rake, shrink=.93, glass='#54636b', frame=('chrome', SS), n=26, posts=(), r=.011, c=None):
    """Curved windscreen standing on a path of points."""
    b = spline(path, n); c = c or sum(b, V()) / n; t = [V((lerp(c.x, p.x, shrink), p.y - rake * (1 if True else 0), p.z + h * (1 - .0 * i))) for i, p in enumerate(b)]
    q = [grid_rows([b, [x.lerp(y, .5) for x, y in zip(b, t)], t], mat='glass', col=glass, to='out', ang=80), tube(t, r, 7, mat=frame[0], col=frame[1]), tube(b, r * 1.25, 7, mat='rubber', col=BLK)]
    for i in (0, n - 1, *posts): q.append(tube([b[i], t[i]], r * .9, 7, mat=frame[0], col=frame[1]))
    return q
def bucket(col, col2, pc, w=.5, pleats=4, h=.55, base=True, z=.12, seat=.36):
    """Helm chair facing forward. Origin on the floor; cushion top at z + seat."""
    q = [cushion(w, .5, .13, .045, .02, pleats, 'x', col=col2, pipe_col=pc, at=(0, 0, seat - .07)), cushion(w, .13, h, .05, .02, pleats, 'x', col=col2, pipe_col=pc).rot(x=-9).move(0, -.25, seat + h / 2 - .04)]
    q += [cushion(.09, .46, .19, .04, .012, col=col, at=(sx * (w / 2 + .01), -.03, seat + .0)) for sx in (-1, 1)] + [cushion(.09, .15, h * .82, .04, .01, col=col).rot(x=-9).move(sx * (w / 2 + .01), -.22, seat + h / 2 - .06) for sx in (-1, 1)]
    if base: q += [cyl(.14, .02, 'z', .006, 24, mat='steel', col='#b9bec2', at=(0, 0, .01)), cyl(.038, seat - .14, 'z', .004, 18, mat='chrome', col=SS, at=(0, 0, (seat - .14) / 2 + .004)), box(w * .7, .36, .025, .006, 1, 'plast', BLK, (0, 0, seat - .15))]
    for p in q: p.move(0, 0, z)
    return q
def dash(w, y, x, z, face=BLK, n=4, sw=6, screenW=0, tilt=55, wood=None):
    """Instrument panel facing aft and up, centred at (x, y, z)."""
    q = [box(w, .24, .02, .008, 2, 'wood' if wood else 'gel', wood or face)]
    if screenW: q += [box(screenW, .13, .012, .006, 2, 'plast', '#0a0b0d', (-.05, .035, .014)), box(screenW * .92, .112, .002, 0, 1, 'lens', '#103246', (-.05, .035, .021)), box(screenW * .5, .006, .002, 0, 1, 'lens', '#25e0c0', (-.05 - screenW * .18, .06, .023)), box(screenW * .3, .03, .002, 0, 1, 'lens', '#ffb02e', (-.05 + screenW * .25, .02, .023))] + [box(screenW * .05, .012 + .05 * abs(sin(i * 1.7)), .002, 0, 1, 'lens', '#25e0c0', (-.05 - screenW * .4 + i * screenW * .06, .015, .023)) for i in range(7)]
    else: q += [gauge(.043 if i in (1, 2) else .03).move((i - (n - 1) / 2) * w * .8 / n, .045, .016) for i in range(n)]
    q += [box(.014, .026, .012, .003, 1, 'plast', '#2f343a', ((i - (sw - 1) / 2) * w * .75 / sw, -.075, .014)) for i in range(sw)] + [box(.008, .004, .003, 0, 1, 'lens', '#ff3b2a' if i % 3 else '#35ff8a', ((i - (sw - 1) / 2) * w * .75 / sw, -.055, .012)) for i in range(sw)]
    for p in q: p.rot(x=tilt).move(x, y, z)
    return q
def throttle(at, col=SS): return [box(.05, .16, .03, .01, 2, 'plast', BLK, at), tube([(at[0], at[1], at[2]), (at[0], at[1] - .03, at[2] + .12)], .009, 8, mat='chrome', col=col), ball(.022, 12, 8, 'plast', BLK, (at[0], at[1] - .032, at[2] + .135), (1.3, 1, 1))]
def sterndrive(m, x, y, z, s=1., node='prop', blades=3, col=BLK, twin=False):
    m.add('base', box(.3 * s, .1, .42 * s, .03, 3, 'gel', col, (x, y - .04, z)), box(.2 * s, .26 * s, .26 * s, .05, 3, 'gel', col, (x, y - .2 * s, z + .02)), strut([(z + .1, y - .28 * s, .3 * s), (z - .2 * s, y - .3 * s, .26 * s), (z - .42 * s, y - .3 * s, .24 * s)], 'gel', col, 8, .3).move(x, 0, 0), box(.26 * s, .4 * s, .014, .005, 2, 'gel', col, (x, y - .36 * s, z - .16 * s)), rev([(0, .24), (.03, .2), (.055, .08), (.055, -.1), (.045, -.14), (0, -.14)], 20, 'y', 'gel', col).scale(s).move(x, y - .3 * s, z - .4 * s), ext([(.07, 0), (-.08, 0), (-.13, -.17), (-.07, -.18)], .016, .005, 1, 'yz', 'gel', col).scale(s).move(x, y - .28 * s, z - .44 * s))
    m.add('base', [tube([(x + sx * .09 * s, y, z - .1), (x + sx * .09 * s, y - .25 * s, z - .08)], .016 * s, 8, mat='chrome', col=SS) for sx in (-1, 1)])
    p = V((x, y - .5 * s, z - .4 * s)); m.add(node, prop(.19 * s, blades, 'chrome', SS).move(*p), pivot=p)
def platform(m, w, y, d, z, col='#a07c50', edge=WHITE, mat='deck'):
    o = fillet([(-w / 2, 0), (w / 2, 0), (w / 2 * .9, -d), (-w / 2 * .9, -d)], [.02, .02, .14, .14], 6, True); m.add('base', ext([(p.x, p.y) for p in o], .06, .02, 3, mat='gel', col=edge, at=(0, y, z)), ext([(p.x * .95, p.y * .9 - d * .05) for p in o], .012, .004, 1, mat=mat, col=col, at=(0, y, z + .034), along=0), [tube([(sx * w * .3, y + .02, z - .16), (sx * w * .3, y - d * .75, z - .03)], .014, 8, mat='steel') for sx in (-1, 1)])
def lights(m, S, wl=((-.5, .5),), yb=None, ystern=-3.1, zl=.06):
    """Bow lights, underwater lamps on the transom."""
    y = yb or S[-1].y - .14; z = zat(S, y) + .03
    m.add('base', rev([(0, .034), (.03, .03), (.04, .012), (.042, 0), (0, 0)], 18, 'z', 'chrome', SS).scale(1, 1.5, 1).move(0, y, z), [box(.02, .045, .016, .006, 2, 'lens', c, (sx * .032, y + .012, z + .015)) for sx, c in ((-1, '#ff2a1a'), (1, '#18ff5a'))])
    for x in wl[0]: m.add('base', cyl(.045, .02, 'y', .005, 20, mat='chrome', col=SS, at=(x, ystern - .008, zl)), cyl(.034, .008, 'y', .002, 18, mat='lens', col='#5fe4ff', at=(x, ystern - .02, zl)))
def towtop(m, y=-.4, z=2.12, mat='steel', col=SS):
    """Tow eye and all-round light; sits on top of the arch and moves up with it."""
    m.add('towerTop', cyl(.032, .09, 'z', .008, 16, mat=mat, col=col, at=(0, y, z)), cyl(.045, .016, 'z', .005, 18, mat=mat, col=col, at=(0, y, z + .045)), ball(.026, 14, 8, mat, col, (0, y, z + .062)), rev([(0, .075), (.022, .07), (.028, .04), (.028, 0), (0, 0)], 14, 'z', 'lens', '#fff4dc').move(.14, y, z - .0), cyl(.02, .02, 'z', .004, 12, mat='plast', col=BLK, at=(.14, y, z - .005)), box(.17, .016, .012, .004, 1, mat, col, (.075, y, z - .018)))
def speaker(node, m, x, y, z, r=.11, col=BLK, ring=SS, L=.26, mat='gel'):
    m.add(node, rev([(0, .5), (.5, .47), (.82, .36), (1, .1), (1.02, -.4), (.98, -.44), (.8, -.4), (0, -.36)], 26, 'y', mat, col).scale(r, L, r).move(x, y, z), torus(r * .92, .007, 26, 7, 'y', mat='chrome', col=ring).move(x, y - L * .44, z), cyl(r * .82, .006, 'y', .002, 24, mat='rubber', col='#33383e', at=(x, y - L * .4, z)), ball(r * .3, 14, 8, 'chrome', ring, (x, y - L * .4, z), (1, .5, 1)), torus(r * .55, .004, 22, 5, 'y', mat='lens', col='#25e0ff').move(x, y - L * .415, z), box(.03, .06, .09, .008, 2, 'steel', '#8f979c', (x, y, z + r + .03)))
def rack(node, m, x, y, z, sx, col=('gel', BLK)):
    """Two-slot board rack pointing outboard."""
    for dy in (-.17, .17):
        for dz in (0, .16): m.add(node, tube(fillet([(x, y + dy, z + dz), (x + sx * .19, y + dy, z + dz - .012), (x + sx * .22, y + dy, z + dz + .09)], .03, 4), .013, 9, mat='rubber', col='#1f2226', flat_=1.2))
        m.add(node, box(.035, .035, .26, .01, 2, col[0], col[1], (x, y + dy, z + .06)))
    m.add(node, box(.03, .4, .035, .01, 2, 'steel', '#aeb4b8', (x, y, z + .06)))
def board(node, m, x, y, z, col='#ffffff', L=1.36, w=.42, mat='tint', stripe=BLK):
    """A wakeboard standing on edge in a rack."""
    s = [i / 14 - 1 for i in range(29)]; o = [(.5 * w * (1 - abs(t) ** 3) ** .48, t * L / 2) for t in s]; pts = o + [(-a, b) for a, b in reversed(o[1:-1])]; b = ext(pts, .02, .008, 2, 'xy', mat, col)
    b.warp(lambda p: (p.x, p.y, p.z + .06 * abs(p.y / L * 2) ** 2.4)); b.add([ext(rrect(w * .66, .11, .03), .03, .01, 2, 'xy', 'plast', stripe, (0, sy * .27, .02)) for sy in (-1, 1)]); m.add(node, b.rot(y=90).move(x, y, z))
def bag(node, m, x, y, sx, sy, sz, z=.12, col='#1d4f86'): m.add(node, cushion(sx, sy, sz, min(sz * .48, .11), .045, col=col, n=4, at=(x, y, z + sz / 2)), cyl(.028, .02, 'z', .004, 12, mat='plast', col='#f0f0ea', at=(x, y - sy * .3, z + sz + .038)), [decal(ext([(-.015, -sy * .46), (.015, -sy * .46), (.015, sy * .46), (-.015, sy * .46)], .002, 0), cushion(sx, sy, sz, min(sz * .48, .11), .045, n=4, at=(x, y, z + sz / 2)), (x + q * sx * .3, y, z + sz + .5), 'z', .005, step=.05).paint('rubber', BLK) for q in (-1, 1)])
def pipes(node, m, xs, y=-3.1, z=.24, r=.05, L=.2, col=SS):
    for x in xs: m.add(node, pipe(r, r * .82, L, 'y', 24, mat='chrome', col=col).rot(x=-6).move(x, y - L * .4, z), cyl(r * .8, .006, 'y', 0, 20, mat='plast', col='#050506', at=(x, y - L * .1, z)), torus(r * 1.15, .01, 24, 7, 'y', mat='chrome', col=col).move(x, y - .008, z))
def scoop(node, m, x, y, z, w=.36, l=.5, h=.16, mat='gel', col=BLK):
    rows = []
    for t, hh, ww in ((0, .15, .5), (.25, .5, .82), (.6, .9, 1), (.92, 1, 1), (1, .97, 1)): rows.append([(w / 2 * ww * math.copysign(abs(cos(a)) ** .6, cos(a)), y - l / 2 + l * t, z + h * hh * sin(a) ** .6) for a in [pi * i / 14 for i in range(15)]])
    m.add(node, grid_rows(rows, mat=mat, col=col, to='up', ang=50), ext([(w / 2 * .9 * math.copysign(abs(cos(a)) ** .6, cos(a)), h * .88 * sin(a) ** .6) for a in [pi * i / 14 for i in range(15)]], .01, 0, 1, 'xz', 'plast', '#08090a', at=(x, y + l * .42, z)), box(w * .8, .008, .008, .002, 1, 'chrome', SS, (x, y + l * .47, z + h * .4)), box(w * .8, .008, .008, .002, 1, 'chrome', SS, (x, y + l * .47, z + h * .65)))
    if x: 
        for p in m.nodes[node][-4:-3]: p.move(x, 0, 0)
def hullkit(m, bv, W, top, y=Y_STERN, zc=(.17, .4), L=1.7, col=('tint', '#ffffff'), fin=None, pod=None, tab=None, guard=True, finz=None):
    """Hull upgrades you can read from the rope: tabs, side pods, corner guards with light strips, stabiliser fins, stern sponsons.
    W = half width at the transom, top = gunwale height there."""
    M, K_ = col; z0, z1 = zc; fx, fy = fin or (W - .06, y + .42); tx = tab or W * .55
    def back(z): h = bv.ray_cast(V((tx, y - 2, z)), V((0, 1, 0))); return h[0].y if h[0] and abs(h[0].y - y) < .6 else y  # the stern may be round
    yl, yh = back(.075), back(.42)
    m.add('up_hull_1', mir(box(.42, .3, .016, .006, 2, M, K_, (tx, yl - .16, .07)), box(.44, .035, .03, .008, 1, 'steel', '#c9ced2', (tx, yl - .02, .075)), [tube([(tx + q, yh - .015, .4), (tx + q, yl - .19, .09)], .017, 8, mat='chrome', col=SS) for q in (-.1, .1)], box(.3, .045, .1, .014, 2, M, K_, (tx, yh - .015, .42))))
    n = 11; rows = []; ya = y + .015
    while not all(bv.ray_cast(V((4, ya, z)), V((-1, 0, 0)))[0] for z in (z0, z1)) and ya < y + .5: ya += .01  # start where the hull really begins
    for k, (t, o) in enumerate(((0, -.02), (0, .06), (.22, .13), (.7, .15), (1, .07), (1, -.02))):
        r = []
        for i in range(n):
            s_ = i / (n - 1); yy = ya + (L - (ya - y - .015)) * s_; z = lerp(lerp(z0, z1, t), lerp(z0, z1, .6), s_ ** 2.5 * .92) + .1 * s_; h = bv.ray_cast(V((4, yy, z)), V((-1, 0, 0))); r.append(V(((h[0].x if h[0] else W) + o * (1 - s_ ** 2.2) + .004, yy, z)))
        rows.append(r)
    p = grid_rows(rows, False, False, M, K_, [None, ('gel', '#f4f3ee'), None, None, None], (1, 0, 0), 34); c = P(); xi = min(r[0].x for r in rows) - .03  # end wall: upright strips from the outline inwards, so it cannot fold over itself
    for a, b in zip(rows, rows[1:]):
        if b[0].z - a[0].z > .002: c.bm.faces.new([c.bm.verts.new(q) for q in (V((xi, a[0].y, a[0].z)), a[0], b[0], V((xi, b[0].y, b[0].z)))])
    for f in c.bm.faces:
        f.normal_update()
        if f.normal.y > 0: f.normal_flip()
    c.paint(M, K_); p.skin = c.skin = 'hull'; m.add('up_hull_2', mir(p, c))
    if guard: m.add('up_hull_3', mir(box(.09, .07, top - .2, .02, 2, 'chrome', SS, (W - .035, y - .012, (top + .16) / 2)), box(.03, .014, top - .32, .005, 1, 'lens', '#ff3a20', (W - .035, y - .052, (top + .16) / 2)), box(.34, .06, .05, .014, 2, 'chrome', SS, (W - .2, y - .01, top - .05))))
    o = fillet([(-.3, 0), (.34, 0), (.02, .34), (-.2, .46), (-.34, .46)], [.02, .02, .1, .04, .04], 4, True); f = ext([(q.x, q.y) for q in o], .036, .013, 2, 'yz', M, K_); f.paint('gel', '#f4f3ee', lambda q: q.calc_center_median().z > .33); f.paint('gel', '#f4f3ee', lambda q: False)
    m.add('up_hull_4', mir(f.rot(y=9).move(fx, fy, (finz or top) + .002), box(.1, .6, .025, .008, 2, 'chrome', SS, (fx, fy, (finz or top) + .004))))
    px, py = pod or (W - .19, y); st = ((.05, .95, 0), (-.3, 1, .0), (-.5, .92, .015), (-.6, .7, .04)); rr = [[V((px + x * k, py + yy, (z0 + z1) / 2 + .12 + z * k + l)) for x, z in rrect(.36, .24, .06, 3)] for yy, k, l in st]
    q = grid_rows(rr, True, mat=M, col=K_, capa=(M, K_), capb=('plast', BLK), ang=40); bmesh.ops.recalc_face_normals(q.bm, faces=q.bm.faces); m.add('up_hull_5', mir(q, box(.2, .012, .035, .005, 1, 'lens', '#ff3a20', (px, py - .605, (z0 + z1) / 2 + .15)), box(.24, .36, .012, .004, 1, 'rubber', BLK, (px, py - .27, (z0 + z1) / 2 + .242))))
