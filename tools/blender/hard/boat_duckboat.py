# Sir Quacksalot: a giant rubber duck with a knighthood, a monocle and a proper helm.
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from boatparts import *
reset(); m = Model(); Y, OR, BR, TK = '#ffffff', '#f2701c', '#d9ad55', '#a8713c'
# body: superellipse stations, tail curling up at the back. y, half width, bottom, top
ST = [(-3.3, .04, 1.5, 1.58), (-3.1, .5, .92, 1.6), (-2.75, 1.1, .34, 1.44), (-2.2, 1.66, -.08, 1.3), (-1.4, 2.0, -.32, 1.27), (-.4, 2.1, -.4, 1.3), (.6, 2.04, -.38, 1.42), (1.5, 1.78, -.28, 1.6), (2.2, 1.36, -.06, 1.62), (2.75, .8, .28, 1.45), (3.02, .03, .8, .9)]
n = 56; rows = []; k = 52
def st(y): return [curve1([(a[0], a[j]) for a in ST], y) for j in (1, 2, 3)]
for i in range(k + 1):
    y = lerp(-3.3, 3.02, .5 - .5 * cos(pi * i / k)); w, a, b = st(y); wl = lerp(a, b, .42); r = []
    for j in range(n): t = tau * j / n; c = cos(t); x = sin(t); e = 2.35; zz = math.copysign(abs(c) ** (2 / e), c); r.append((w * math.copysign(abs(x) ** (2 / e), x), y, wl + ((b - wl) if zz > 0 else (wl - a)) * zz))
    rows.append(r)
body = grid_rows(rows, True, mat='tint', col=Y, to='out', ang=70, capa=True, capb=True)
bvb = BVHTree.FromBMesh(body.bm)
# cockpit well cut into the back
CP = [(.8, -2.05), (1.18, -1.7), (1.3, -.9), (1.22, -.05), (.85, .45), (0, .56)]; cp = [(p.x, p.y) for p in spline([(0, -2.12, 0)] + [(x, y, 0) for x, y in CP], 24)]; cp[-1] = (0, .56); oc = cp + [(-x, y) for x, y in reversed(cp[1:-1])]
body.cut(ext([(x, y) for x, y in oc], 1.5, 0, 1, mat='gel', col='#f6e7b4', at=(0, 0, .55 + .75))); m.add('base', body)
def sk(x, y, z0=5): q = bvb.ray_cast(V((x, y, z0)), V((0, 0, -1))); return q[0] if q[0] else V((x, y, 1.3))
rimp = [sk(x * 1.02, y) for x, y in oc]; m.add('base', tube([p + V((0, 0, .025)) for p in rimp], .062, 12, True, 'wood', TK), tube([p + V((0, 0, .092)) for p in rimp], .012, 7, True, 'steel', BR))
m.add('base', floor([V((x * .985, y, .56)) for x, y in cp], 14, 0, 'deck', TK), [tube([V((sx * p.x * .99, p.y, .6)) for p in [V((x, y, 0)) for x, y in cp]], .025, 7, mat='wood', col='#7a4a26') for sx in (-1, 1)])
# moulded seam and squeaker valve, like the bath toy
seam = [V(rows[i][n // 4 + 4]) for i in range(1, k)]; m.add('base', tube(seam + [V((-p.x, p.y, p.z)) for p in reversed(seam)], .014, 6, True, mat='tint', col='#e6e2d8'))
m.add('base', cyl(.16, .04, 'y', .015, 28, mat='tint', col='#e6e2d8', at=(0, -2.93, .72)).rot(x=0), torus(.09, .02, 24, 8, 'y', mat='gel', col=OR).move(0, -2.98, .72))
for sd in ('x', '-x'): body.skin = 'hull'; m.add('base', decal(text('SIR QUACKSALOT', .2, shear=.08, space=1.05), body, (4, 1.62, .66), sd, .006, flip=sd == '-x', step=.06).paint('gel', '#1d2a55'))
# wings: three layered feathers each side
for sx in (-1, 1):
    for i, (l, w, z, o) in enumerate(((1.75, .52, .9, 0), (1.42, .42, 1.02, .05), (1.05, .32, 1.12, .1))):
        r = []
        for a in range(15):
            t = a / 14; hh = w * sin(pi * min(1, t * .85 + .12)) ** .7 * (1 if t < .97 else .3); y = .55 - t * l - (.1 * i); q = bvb.ray_cast(V((sx * 4, y, z - .12 * t)), V((-sx, 0, 0)))[0] or V((sx * 1.6, y, z)); x = abs(q.x); lift = .16 * t ** 2 + o + .02
            r.append([(sx * (x + lift + d), y, z - .14 * t + .28 * t * t + h_) for d, h_ in ((-.05, hh * .5), (.05, hh * .46), (.11, hh * .15), (.1, -hh * .2), (.04, -hh * .5), (-.05, -hh * .46))])
        f = grid_rows(r, True, mat='tint', col=['#f3ead4', '#fbf6ea', '#ffffff'][i], ang=60, capa=True, capb=True); bmesh.ops.recalc_face_normals(f.bm, faces=f.bm.faces); m.add('base', f.smooth_sub(1).paint())
# tail feathers
for a in (-1, 0, 1): m.add('base', tube(spline([(a * .16, -2.85, 1.42), (a * .24, -3.15, 1.62), (a * .3, -3.3, 1.92 + (a == 0) * .1)], 9), [.2, .21, .2, .18, .16, .13, .1, .06, .02], 14, mat='tint', col='#fbf6ea', flat_=.55, up=(1, 0, .01)))
# neck and head
hd = V((0, 1.72, 2.52)); R_ = .88
neck = rev([(1.45, -.12), (1.2, .06), (.98, .22), (.84, .4), (.765, .6), (.74, .84)], 44, 'z', 'tint', Y, 80)
def foot(a): # how far the foot of the neck may reach in this direction and still sink into the body, clear of the cockpit
    r = 1.45
    while r > .8:
        x, y = r * cos(a), 1.55 + r * sin(a); q = bvb.ray_cast(V((x, y, 5)), V((0, 0, -1)))
        if q[0] and q[0].z > 1.3 and y > .74: break
        r -= .01
    return r
FT = [foot(tau * i / 88) for i in range(88)]; FT = [sum(FT[(i + d) % 88] for d in range(-2, 3)) / 5 - .015 for i in range(88)]
def settle(p):
    r = math.hypot(p.x, p.y)
    if r < .77: return p
    u = (math.atan2(p.y, p.x) % tau) / tau * 88; f = lerp(FT[int(u) % 88], FT[(int(u) + 1) % 88], u % 1); k_ = (.765 + (r - .765) * (f - .765) / (1.45 - .765)) / r; return V((p.x * k_, p.y * k_, p.z))
neck = neck.warp(settle).warp(lambda p: (p.x, p.y + .19 * smooth(.3, .84, p.z), p.z)).move(0, 1.55, 1.3); m.add('base', neck)
head = ball(R_, 44, 26, 'tint', Y, tuple(hd), (1, 1.04, .97)); m.add('base', head)
bh = BVHTree.FromBMesh(head.bm)
# bill: upper and lower halves, open in a polite smile
def bill(z0, th, L_, w, lift, col, up):
    r = []
    for i in range(12):
        t = i / 11; hw = w * (1 - .1 * t) * (1 if t < .55 else max(.03, 1 - ((t - .55) / .45) ** 2.4) ** .5); y = hd.y + R_ * .74 + L_ * t; zc = z0 + lift * t * t; h_ = th * (1 - .45 * t) * (1 if t < .8 else max(.12, 1 - ((t - .8) / .2) ** 2) ** .5); r.append([(hw * cos(a), y, zc + h_ * sin(a) * (1 if (sin(a) > 0) == up else .3)) for a in [tau * j / 24 for j in range(24)]])
    q = grid_rows(r, True, mat='gel', col=col, ang=70, capa=True, capb=True); bmesh.ops.recalc_face_normals(q.bm, faces=q.bm.faces); return q
m.add('base', bill(hd.z - .1, .24, .72, .5, .16, OR, True), bill(hd.z - .24, .13, .56, .42, -.05, '#dd5d10', False), ball(.3, 18, 8, 'skin', '#b83a3a', (0, hd.y + .82, hd.z - .17), (1.1, 1.2, .16)), [ball(.026, 10, 6, 'plast', '#7a3208', (sx * .13, hd.y + 1.0, hd.z + .125), (1, 1.6, .5)) for sx in (-1, 1)])
# eyes with lids, monocle with chain, brows
for sx in (-1, 1):
    d = V((sx * .47, .8, .3)).normalized(); q = bh.ray_cast(hd + d * 3, -d); p, nn = q[0], q[1]
    e = ball(.2, 26, 16, 'gel', '#fbfaf4', (0, 0, -.03), (.92, 1.12, .5)); e.add(ball(.118, 22, 12, 'gel', '#0a0a0c', (0, -.0, .035), (.92, 1.1, .38)), ball(.034, 10, 7, 'gel', '#ffffff', (.045, .06, .07), (1, 1, .5))); m.add('base', e.aim(nn).move(*p))
    m.add('base', tube([(lambda u: bh.ray_cast(hd + u * 3, -u)[0] + u * .03)((p + V((sx * a * .19, 0, .27 + .05 * (1 - a * a) + (.05 * a if sx > 0 else 0))) - hd).normalized()) for a in (-1, -.5, 0, .5, 1)], [.012, .03, .036, .03, .012], 9, mat='gel', col='#6b3a12'))
    if sx > 0:
        mo = torus(.235, .024, 40, 10, mat='steel', col=BR).aim(nn).move(*(p + nn * .11)); m.add('base', mo); c0 = p + nn * .11 + V((.17, 0, -.17)); m.add('base', tube(spline([tuple(c0), (.92, 2.1, 2.05), (.98, 1.9, 1.75), (.9, 1.95, 1.52)], 24), .012, 6, mat='steel', col=BR))
# top hat, tipped
hat = rev([(0, .0), (.62, .0), (.68, .035), (.7, .075), (.67, .085), (.6, .055), (.44, .05), (.42, .09), (.42, .2), (.425, .22), (.44, .7), (.46, .735), (.43, .76), (0, .765)], 40, 'z', 'fabric', '#1a1a20', 50, paints=[('fabric', '#1a1a20')] * 7 + [('fabric', '#b5202c')] + [('fabric', '#1a1a20')] * 5).add(box(.12, .02, .1, .01, 2, 'steel', BR, (0, .425, .15))); m.add('base', hat.rot(x=-7, y=9).move(.08, hd.y - .06, hd.z + .8))
# bow tie and a knight's medal
for sx in (-1, 1): m.add('base', grid_rows([[V((sx * (.05 + .34 * t), 2.52 + .13 * sin(pi * t) * s_ - .1 * t, 1.62 + (.05 + .14 * t) * c_)) for t in [i / 6 for i in range(7)]] for c_, s_ in ((1, .0), (.7, .8), (0, 1), (-.7, .8), (-1, 0), (-.7, -.4), (0, -.5), (.7, -.4))], loop=True, mat='fabric', col='#1d2a55', ang=70))
m.add('base', box(.13, .16, .13, .05, 3, 'fabric', '#1d2a55', (0, 2.56, 1.62)), decal(ext([(-.06, -.12), (.06, -.12), (.06, .12), (-.06, .12)], .002, 0), body, (.5, 5, 1.2), 'y', .012).paint('gel', '#b5202c') if False else None)
# deck furniture: ship's wheel on a binnacle, captain's chair, benches, brass rails
m.add('base', rev([(0, 0), (.2, 0), (.2, .04), (.12, .08), (.1, .5), (.13, .56), (.15, .6), (.13, .64), (0, .66)], 24, 'z', 'wood', '#7a4a26').move(0, .16, .56), cyl(.13, .08, 'z', .02, 26, mat='steel', col=BR, at=(0, .16, 1.24)), ball(.115, 22, 12, 'glass', '#dff0f0', (0, .16, 1.27), (1, 1, .7)), cyl(.03, .2, 'y', .004, 14, mat='steel', col=BR, at=(0, .04, 1.02)))
wh = torus(.25, .02, 40, 9, mat='wood', col='#8a5527').add(torus(.225, .006, 40, 6, mat='steel', col=BR).move(0, 0, .018), cyl(.06, .05, 'z', .01, 22, mat='steel', col=BR))
for i in range(8): a = tau * i / 8; wh.add(tube([(cos(a) * r_, sin(a) * r_, 0) for r_ in (.05, .12, .2, .25, .29, .33, .365, .375)], [.012, .016, .012, .013, .012, .019, .014, .006], 9, mat='wood', col='#8a5527'))
m.add('wheel', wh.rot(x=84).move(0, -.09, 1.02), pivot=(0, -.09, 1.02), tilt=84); m.empty('driverSeat', (0, -.62, 1.0), 0, 0, {'wheelR': .25})
m.add('base', [p.move(0, -.62, .56) for p in bucket('#6b2018', '#8a2a20', BR if False else '#e0c27a', .52, 5, .5, z=0, seat=.42)])
for sx in (-1, 1): m.add('base', cushion(.36, 1.0, .12, .045, .02, 6, 'y', col='#8a2a20', pipe_col='#e0c27a', at=(sx * .98, -.95, .9)), box(.34, .98, .3, .015, 2, 'wood', '#8a5527', (sx * .98, -.95, .71)))
lid(m, [V((x * 1.0, y, sk(x * 1.02, y).z + .02)) for x, y in cp])
rp = [p + V((0, 0, .36)) for p in rimp]; N_ = len(rp); arcp = [rp[i] for i in range(3, 17)]; 
for sx in (-1, 1): m.add('base', tube([V((sx * p.x, p.y, p.z)) for p in arcp], .019, 9, mat='steel', col=BR), [tube([V((sx * arcp[i].x, arcp[i].y, arcp[i].z - .33)), V((sx * arcp[i].x, arcp[i].y, arcp[i].z))], .014, 8, mat='steel', col=BR) for i in (0, 3, 6, 10, 13)], [ball(.028, 12, 8, 'steel', BR, V((sx * arcp[i].x, arcp[i].y, arcp[i].z))) for i in (0, 13)])
m.add('base', torus(.27, .06, 32, 12, mat='gel', col=OR).paint('gel', '#fbf7ea', lambda f: (math.atan2(f.calc_center_median().y, f.calc_center_median().x) + pi) % (pi / 2) < .5).rot(x=80).move(0, -2.27, 1.42) if False else None)
# paddling feet behind, propeller between them, exhaust snorkel
for sx in (-1, 1): m.add('base', tube([(sx * .6, -1.7, .1), (sx * .66, -2.75, -.12), (sx * .68, -3.15, -.2)], [.11, .09, .08], 12, mat='gel', col=OR), ext([(0, .1), (.1, .06), (.3, -.34), (.17, -.3), (.1, -.42), (0, -.32), (-.1, -.42), (-.17, -.3), (-.3, -.34), (-.1, .06)], .06, .025, 3, 'xy', 'gel', OR).rot(x=16).move(sx * .68, -3.16, -.2))
m.add('base', cyl(.05, 1.1, 'y', .01, 16, mat='steel', col=BR, at=(0, -2.5, -.2))); m.add('prop', prop(.24, 4, 'steel', BR, .055, 30).move(0, -3.08, -.2), pivot=(0, -3.08, -.2)); m.add('base', [cyl(.05, .05, 'y', .008, 20, mat='lens', col='#5fe4ff', at=tuple(bvb.ray_cast(V((x, -6, .3)), V((0, 1, 0)))[0])) for x in (-.4, .4)])
# mast behind the chair: brass pole, rope stays, tow ring
m.piv['tower'] = V((0, 0, .56)); m.add('tower', tube([(0, -.98 if False else -1.05, .56), (0, -.72, 1.32), (0, -.4, 2.08)] if False else [(0, -.4 - .55, .56), (0, -.4, 2.08)], [.05, .032], 16, mat='steel', col=BR), mir(tube([(1.24, -1.5, 1.32), (.03, -.42, 2.02)], .013, 7, mat='fabric', col='#d9c79a'), tube([(1.2, .1, 1.36), (.03, -.38, 2.02)], .013, 7, mat='fabric', col='#d9c79a'))); towtop(m, mat='steel', col=BR); m.add('base', cyl(.1, .05, 'z', .015, 24, mat='steel', col=BR, at=(0, -.95, .58)))
m.add('base', [rev([(0, .1), (.05, .09), (.062, .05), (.062, 0), (0, 0)], 16, 'z', 'lens', c).move(sx * 1.32, .9, sk(1.32, .9).z - .02) for sx, c in ((-1, '#ff2a1a'), (1, '#18ff5a'))], [torus(.066, .012, 18, 6, mat='steel', col=BR).move(sx * 1.32, .9, sk(1.32, .9).z + .0) for sx in (-1, 1)])
m.empty('stern', (0, -3.2, 0)); m.empty('spot', (0, -.46, 1.95))
# upgrades
for sx in (-1, 1):
    m.add('up_engine_1', tube(spline([(sx * .55, -2.35, 1.2), (sx * .58, -2.5, 1.5), (sx * .7, -2.75, 1.66)], 10), .06, 14, mat='steel', col=BR), rev([(.06, 0), (.13, .12), (.12, .13), (.05, .02)], 22, 'z', 'steel', BR).aim((sx * .12, -.6, .4)).move(sx * .7, -2.75, 1.66)); m.add('up_engine_3', tube(spline([(sx * .85, -2.15, 1.2), (sx * .92, -2.35, 1.62), (sx * 1.08, -2.62, 1.84)], 10), .07, 14, mat='steel', col=BR), rev([(.07, 0), (.16, .14), (.15, .15), (.06, .02)], 24, 'z', 'steel', BR).aim((sx * .16, -.6, .4)).move(sx * 1.08, -2.62, 1.84))
m.add('up_engine_2', cyl(.3, .5, 'y', .05, 28, mat='steel', col=BR, at=(0, -2.5, 1.38)), [torus(.302, .015, 28, 7, 'y', mat='steel', col='#8a6a2c').move(0, y, 1.38) for y in (-2.65, -2.5, -2.35)], gauge(.07).rot(x=0).move(0, -2.5, 1.69)); m.add('up_engine_4', rev([(.1, 0), (.1, .5), (.14, .55), (.18, .66), (.16, .67), (.08, .56), (.08, 0)], 24, 'z', 'steel', BR).move(0, -2.42, 1.62)); m.add('up_engine_5', mir(ball(.16, 20, 12, 'steel', BR, (.36, -2.5, 1.36)), tube([(.36, -2.5, 1.5), (.2, -2.5, 1.62)], .025, 9, mat='steel', col=BR), torus(.05, .008, 16, 6, mat='lens', col='#ff7a2a').move(.36, -2.5, 1.525)))
def egg(node, x, y, s): m.add(node, ball(.22 * s, 20, 14, 'gel', '#f6efdd', (x, y, .56 + .2 * s), (.85, 1.15, .9)), torus(.17 * s, .03, 22, 7, mat='fabric', col='#d9c79a').move(x, y, .59))
for i, (x, y, s) in enumerate(((-.5, .05, 1.1), (.52, .0, 1.25), (-.45, -1.6, 1.3), (.45, -1.6, 1.4), (0, -1.75, 1.7))): egg(f'up_ballast_{i + 1}', x, y, s)
for sx, nd in ((-1, 'up_tower_1'), (1, 'up_tower_2')): m.add(nd, tube([(0, -.42, 1.72), (sx * .62, -.42, 1.72)], .02, 10, mat='steel', col=BR)); rack(nd, m, sx * .62, -.42, 1.62, sx, ('steel', BR))
board('up_tower_2', m, .74, -.42, 1.84, '#1d2a55', mat='gel', stripe=BR); board('up_tower_3', m, -.74, -.42, 1.84, OR, mat='gel', stripe='#fbf7ea')
for sx in (-1, 1): m.add('up_tower_4_top', rev([(.03, 0), (.05, .1), (.09, .2), (.16, .27), (.15, .28), (.03, .1)], 24, 'z', 'steel', BR).aim((sx * .3, -1, .05)).move(sx * .1, -.44, 1.88))
m.add('up_tower_5_top', tube([(0, -.4, 2.16), (0, -.4, 3.3)], [.018, .01], 9, mat='steel', col=BR), ball(.03, 12, 8, 'steel', BR, (0, -.4, 3.31)), grid_rows([[(.05 * sin(i * .8) * i / 10, -.42 - i * .075, 3.24 - s * (.44 - .02 * i) - .0 * i) for i in range(11)] for s in (0, .33, .66, 1)], mat='fabric', col='#1d2a55', paints=[('fabric', '#1d2a55'), ('fabric', '#fbf7ea'), ('fabric', '#1d2a55')], to=(1, 0, 0), ang=80).solid(.008))
hullkit(m, bvb, .95, 1.42, y=-2.72, zc=(.24, .5), L=1.9, col=('gel', OR), fin=(1.1, -2.0), pod=(.75, -2.6), tab=.45, guard=False, finz=min(sk(1.1, -2.0 + d).z for d in (-.3, 0, .3)))
bar = [V((x, bvb.ray_cast(V((x, -6, .78)), V((0, 1, 0)))[0].y - .05, .78)) for x in [lerp(.3, 1.12, i / 10) for i in range(11)]] # brass bumper with a light strip, following the round tail
m.add('up_hull_3', mir(tube(bar, .045, 12, mat='steel', col=BR), tube([p + V((0, -.043, .0)) for p in bar[2:-2]], .012, 7, mat='lens', col='#ff3a20'), [ball(.055, 12, 8, 'steel', BR, tuple(bar[i])) for i in (0, -1)], [cyl(.025, .12, 'y', .004, 10, mat='steel', col=BR, at=(bar[i].x, bar[i].y + .05, .78)) for i in (2, 8)]))
m.skin_only = ('tint',); m.skin_big(.12, only=('tint',)); m.export('boats/duckboat.glb')
