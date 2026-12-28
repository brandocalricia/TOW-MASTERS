# Miss Thunderclap: vintage-look unlimited hydroplane. Two sponsons, pickle-fork nose, big V12, big wing.
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from boatparts import *
reset(); m = Model(); CR, RD, NV, YE = '#f4eedd', '#c4201f', '#16233f', '#ffb21a'
def fus(rows, paints=None, cap=('gel', CR), capb=True, ang=36, n=28, mat='gel', col=CR):
    """rows: (y, half width, bottom z, top z, exponent)"""
    r = []
    for y, w, a, b, e in rows: r.append([(w * math.copysign(abs(sin(t)) ** (2 / e), sin(t)), y, (a + b) / 2 + (b - a) / 2 * math.copysign(abs(cos(t)) ** (2 / e), cos(t))) for t in [tau * i / n for i in range(n)]])
    q = grid_rows(r, True, mat=mat, col=col, paints=paints, ang=ang, capa=cap, capb=cap if capb else False); bmesh.ops.recalc_face_normals(q.bm, faces=q.bm.faces); return q
def interp(st, k): # denser stations through a smooth curve
    ys = [s[0] for s in st]; out = []
    for i in range(k + 1): y = lerp(ys[0], ys[-1], i / k); out.append((y,) + tuple(curve1([(s[0], s[j]) for s in st], y) for j in range(1, 5)))
    return out
# centre deck: a wide flat wing between the sponsons
P2 = [(1.18, -3.1), (1.3, -2.4), (1.42, -1.0), (1.46, .6), (1.2, 2.2), (.95, 3.0), (.55, 3.2), (.42, 3.0), (0, 2.92)]
ol = [(p.x, p.y) for p in spline([(x, y, 0) for x, y in P2], 26)]; ol[-1] = (0, 2.92); full = ol + [(-x, y) for x, y in reversed(ol[:-1])]
def lay(z, s): return [(x * s, -.1 + (y + .1) * (1 - (1 - s) * .5), z + .1 * smooth(-1, 3.2, y) - .0 * abs(x)) for x, y in full]
dk = grid_rows([lay(.0, .9), lay(.04, .97), lay(.2, 1.0), lay(.3, .985), lay(.335, .95)], True, mat='gel', col=NV, paints=[('gel', CR), ('gel', CR), ('gel', RD), ('gel', CR)], ang=50); bmesh.ops.recalc_face_normals(dk.bm, faces=dk.bm.faces); m.add('base', dk)
half = [V(p) for p in lay(.335, .95)[:26]]; top = floor(half, 14, .06, 'gel', CR); m.add('base', top, floor([V(p) for p in lay(.0, .9)[:26]], 8, 0, 'gel', CR, 'down'))
# sponsons with their own planing steps; tips run ahead as the fork
for sx in (-1, 1):
    sp = fus(interp([(.2, .3, .06, .36, 3.5), (.8, .4, -.12, .46, 3.4), (1.8, .43, -.2, .54, 3.2), (3.0, .41, -.1, .58, 3), (4.2, .3, .16, .56, 2.6), (4.9, .17, .32, .5, 2.2), (5.2, .04, .4, .44, 2)], 26), paints=[('gel', CR) if i < 15 else ('gel', RD) if i < 18 else ('gel', NV) if i < 19 else ('tint', '#ffffff') for i in range(26)]).move(sx * 1.45, 0, 0); m.add('base', sp)
    m.add('base', box(.62, .02, .22, .006, 2, 'steel', '#aeb4b8', (sx * 1.45, .24, -.02)), ext([(-.12, 0), (.16, 0), (.1, -.3), (-.02, -.34)], .014, .005, 2, 'yz', 'steel', '#c9ced2').move(sx * 1.9 - sx * .1, .7, .0), [bolt(.008, (sx * 1.45 + a * .26, .228, .05), (0, -1, 0)) for a in (-1, -.5, 0, .5, 1)])
    for sd, F in (('x', False), ('-x', True)):
        if (sd == 'x') == (sx > 0): m.add('base', decal(text('7', .5, shear=.15), sp, (3, 1.75, .19), sd, .005, flip=F, step=.08).paint('gel', NV), decal(text('MISS THUNDERCLAP', .16, shear=.1, space=1.05), sp, (3, 2.95, .26), sd, .005, flip=F, step=.06).paint('gel', RD) if False else None)
# centre fuselage: nose, cockpit, engine bay
f = fus(interp([(-3.0, .34, .3, .56, 3), (-2.0, .44, .28, .78, 3), (-1.0, .47, .28, .86, 3), (0, .46, .3, .88, 2.9), (1.0, .43, .32, .92, 2.7), (2.0, .36, .34, .84, 2.5), (3.2, .22, .38, .68, 2.3), (3.95, .05, .47, .55, 2)], 40), paints=[('gel', CR)] * 30 + [('gel', RD)] * 4 + [('gel', NV)] + [('tint', '#ffffff')] * 5)
f.cut(ext([(-.30, -.52), (.30, -.52), (.33, .1), (.26, .42), (-.26, .42), (-.33, .1)], 1.0, 0, 1, 'xy', 'vinyl', '#6b2a1c', at=(0, .62, 1.0))); f.cut(box(.6, 1.36, .5, 0, 1, 'plast', '#17191c', (0, -1.1, .86))); m.add('base', f)
for sd in ('x', '-x'): m.add('base', decal(text('MISS THUNDERCLAP', .23, shear=.12, space=1.08), f, (3, 1.75, .62), sd, .005, flip=sd == '-x', step=.06).paint('gel', NV) if False else None)
bt = BVHTree.FromBMesh(top.bm); m.add('base', [decal(text('MISS THUNDERCLAP', .19, shear=.1, space=1.05).rot(z=sx * 90), top, (sx * .8, -.62, 3), 'z', .005, step=.1).paint('gel', NV) for sx in (-1, 1)])
for x0, x1, c in ((1.2, 1.26, RD), (1.28, 1.31, NV)): m.add('base', mir(decal(ext([(x0 - 1.2, -1.2), (x1 - 1.2, -1.2), (x1 - 1.2 + .06, 1.4), (x0 - 1.2 + .06, 1.4)], .002, 0), top, (1.1, -1.2, 3), 'z', .005).paint('gel', c)))
bf = BVHTree.FromBMesh(f.bm)
# cockpit: leather rim, bucket, dials, screen
rim = [V((x, .62 + y, 0)) for x, y in [(p.x, p.y) for p in fillet([(-.31, -.53), (.31, -.53), (.34, .1), (.27, .43), (-.27, .43), (-.34, .1)], .08, 5, True)]]; pr = []
for p in rim: q = bf.ray_cast(V((p.x * 1.05, p.y + (p.y - .62) * .04, 3)), V((0, 0, -1)))[0]; pr.append(q + V((0, 0, .008)) if q else V((p.x, p.y, .9)))
m.add('base', tube(pr, .026, 9, True, 'vinyl', '#7a3420'), cushion(.48, .12, .5, .05, .02, 5, 'x', col='#7a3420', pipe_col='#e0c9a0').rot(x=-14).move(0, .2, .74), cushion(.46, .4, .1, .045, .02, 5, 'x', col='#7a3420', pipe_col='#e0c9a0', at=(0, .42, .56)), dash(.5, .97, 0, .8, '#d9dcda', n=4, sw=5, tilt=66))
m.add('wheel', wheel(.155, '#5a3319', '#d8dadd', 4, rim='wood').rot(x=66).move(0, .8, .8), pivot=(0, .8, .8), tilt=66); m.empty('driverSeat', (0, .4, .62), 0, 0, {'wheelR': .155})
b = [V((sx_ * x, y, 0)) for sx_, x, y in ((1, .36, .72), (1, .3, 1.02), (1, .16, 1.18), (1, 0, 1.22), (-1, .16, 1.18), (-1, .3, 1.02), (-1, .36, .72))]; b = [V((p.x, p.y, (bf.ray_cast(V((p.x, p.y, 3)), V((0, 0, -1)))[0] or V((0, 0, .85))).z)) for p in b]; m.add('base', screen(b, .22, .2, .8, '#8fa6ad', posts=(8, 17), c=V((0, 0, 0))))
m.add('base', tube(fillet([(-.26, .1, .8), (-.26, .02, 1.28), (.26, .02, 1.28), (.26, .1, .8)], .12, 6), .024, 12, mat='chrome', col=SS), tube([(0, .02, 1.28), (0, -.34, .92)], .018, 10, mat='chrome', col=SS))
# the engine: V12 with twelve stacks, magnetos and a blower
m.add('base', box(.34, 1.3, .26, .03, 3, 'steel', '#7d858a', (0, -1.1, .84)))
for sx in (-1, 1):
    m.add('base', box(.17, 1.24, .13, .03, 3, 'gel', RD, (0, 0, 0)).rot(y=sx * 32).move(sx * .15, -1.1, 1.02), [bolt(.01, (sx * .19, -1.64 + i * .216, 1.085), (sx * .5, 0, .85)) for i in range(6)])
    for i in range(6): y = -1.6 + i * .2; m.add('base', tube(spline([(sx * .23, y, .97), (sx * .36, y - .01, 1.0), (sx * .45, y - .07, 1.1), (sx * .48, y - .15, 1.24)], 9), [.032, .032, .032, .032, .032, .033, .034, .036, .038], 12, mat='chrome', col='#d9cbb4' if i % 2 else '#cfd3df'), torus(.035, .008, 14, 6, 'x', mat='steel', col='#8f979c').move(sx * .245, y, .97))
m.add('base', box(.22, .74, .1, .025, 3, 'steel', '#c9ced2', (0, -1.15, 1.12)), [box(.23, .012, .07, .003, 1, 'steel', '#8f979c', (0, -1.46 + i * .062, 1.13)) for i in range(11)], [tube([(sx * .02, -.5, .98), (sx * .1, -.52, 1.1), (sx * .13, -.7, 1.12)], .012, 7, mat='rubber', col='#e0a020') for sx in (-1, 1)], cyl(.1, .1, 'y', .012, 26, mat='steel', col='#aeb4b8', at=(0, -.46, .92)), cyl(.05, .13, 'y', .008, 22, mat='chrome', col=SS, at=(0, -.44, .92)))
scoop('up_engine_0_1', m, 0, -1.12, 1.17, .24, .5, .13, 'gel', NV); scoop('up_engine_2_3', m, 0, -1.12, 1.17, .3, .6, .22, 'chrome', SS); scoop('up_engine_4', m, 0, -1.12, 1.17, .38, .68, .3, 'tint', '#ffffff')
# tail: twin fins and the wing
for sx in (-1, 1):
    fin_ = grid_rows([[(w, y + u, z) for u, w in airfoil(c, .1, 7, 0)] for z, y, c in ((.32, -2.35, 1.3), (.8, -2.45, 1.08), (1.3, -2.55, .9), (1.72, -2.62, .8))], True, mat='gel', col=CR, paints=[('gel', CR), ('gel', RD), ('tint', '#ffffff')], ang=50, capb=('gel', NV)); bmesh.ops.recalc_face_normals(fin_.bm, faces=fin_.bm.faces); m.add('base', fin_.move(sx * .98, 0, 0))
m.add('base', wing([(-1.55, -2.66, 1.74, .62, 3), (-.98, -2.63, 1.72, .7, 3), (0, -2.6, 1.72, .74, 3), (.98, -2.63, 1.72, .7, 3), (1.55, -2.66, 1.74, .62, 3)], 'tint', '#ffffff', 10, .05, .13), [ext(fillet([(-3.05, 1.55), (-2.25, 1.6), (-2.22, 1.88), (-3.05, 1.96)], .08, 4, True), .022, .008, 2, 'yz', 'gel', NV, at=(sx * 1.56, 0, 0)) for sx in (-1, 1)], decal(text('THUNDERCLAP', .3, shear=.12, space=1.05), wing([(-1.5, -2.66, 1.74, .62, 3), (0, -2.6, 1.72, .74, 3), (1.5, -2.66, 1.74, .62, 3)], 'tint', '#ffffff', 10, .05, .13), (0, -2.63, 4), 'z', .006, step=.08).paint('gel', NV))
# front canard between the fork tips
m.add('base', wing([(-1.28, 4.45, .5, .3, 2), (0, 4.4, .5, .34, 2), (1.28, 4.45, .5, .3, 2)], 'gel', NV, 8, .04, .13), strut([(.46, 3.86, .2), (.5, 4.38, .2)], 'gel', NV, 6, .3) if False else tube([(0, 3.7, .5), (0, 4.35, .5)], .03, 12, mat='chrome', col=SS))
# prop, rudder, strut
m.add('base', tube([(0, -2.3, .12), (0, -3.32, -.13)], .022, 12, mat='chrome', col=SS), box(.05, .2, .3, .01, 2, 'steel', '#aeb4b8', (0, -3.18, .05)), ext(fillet([(-3.62, .25), (-3.3, .25), (-3.38, -.42), (-3.5, -.42)], .04, 3, True), .022, .008, 2, 'yz', 'steel', '#c9ced2', at=(.42, 0, 0)), box(.1, .3, .1, .02, 2, 'steel', '#8f979c', (.42, -3.2, .2))); m.add('prop', prop(.22, 3, 'steel', '#c9a050', .04, 38).move(0, -3.4, -.15), pivot=(0, -3.4, -.15))
# tow mast: faired leg off the roll bar with two stays
m.piv['tower'] = V((0, 0, .4)); m.add('tower', strut([(.86, -.36, .36), (1.4, -.38, .28), (2.08, -.4, .2)], 'gel', CR, 9, .3), mir(tube([(1.02, -1.55 + .0, .4), (.04, -.44, 1.98)], .017, 10, mat='chrome', col=SS), tube([(1.02, .7, .42), (.04, -.36, 1.98)], .017, 10, mat='chrome', col=SS))); towtop(m, mat='chrome'); m.add('base', mir(box(.1, .1, .03, .008, 2, 'chrome', SS, (1.02, -1.55, .39)), box(.1, .1, .03, .008, 2, 'chrome', SS, (1.02, .7, .42))))
m.add('base', mir(cleat((1.15, -2.95, .37)), [bolt(.008, (1.36, y, .33), (.6, 0, 1), kind='dome') for y in [-2.2 + i * .25 for i in range(11)]]))
m.add('base', [box(.02, .05, .02, .006, 2, 'lens', c, (sx * 1.45, 4.55, .565)) for sx, c in ((-1, '#ff2a1a'), (1, '#18ff5a'))], [cyl(.045, .02, 'y', .005, 20, mat='chrome', col=SS, at=(x, -3.0, .17)) for x in (-.7, .7)], [cyl(.034, .012, 'y', .002, 18, mat='lens', col='#5fe4ff', at=(x, -3.012, .17)) for x in (-.7, .7)])
m.empty('stern', (0, -3.2, 0)); m.empty('spot', (0, -3.02, 1.66)); m.add('base', cyl(.07, .1, 'y', .02, 20, mat='gel', col=NV, at=(0, -2.96, 1.66)), cyl(.055, .012, 'y', .003, 18, mat='lens', col='#fff2d0', at=(0, -3.015, 1.66)))
# upgrades
m.add('up_engine_1', [torus(.042, .006, 16, 6, mat='lens', col='#ff7a2a').move(sx * .482, -1.76 + i * .2, 1.245) for sx in (-1, 1) for i in range(6)]); m.add('up_engine_3', mir(rev([(.0, .3), (.07, .27), (.1, .15), (.1, -.3), (.07, -.42), (.06, -.42), (.05, -.3), (0, -.3)], 24, 'y', 'steel', '#c9ced2').move(.62, -2.1, .52), torus(.1, .01, 24, 6, 'y', mat='chrome', col=SS).move(.62, -2.0, .52), box(.03, .3, .14, .01, 2, 'gel', NV, (.62, -2.1, .4)))); m.add('up_engine_5', rev([(.12, .0), (.17, -.04), (.19, -.2), (.15, -.42), (.13, -.42), (.12, -.1), (0, -.1)], 28, 'y', 'chrome', '#d9c9b0').move(0, -2.75, .66), torus(.15, .008, 28, 6, 'y', mat='lens', col='#ff5a1f').move(0, -3.14, .66), rev([(0, .4), (.1, .34), (.13, .2), (.12, 0)], 24, 'y', 'gel', RD).move(0, -2.75, .66))
def pod(node, x, y, l, col): m.add(node, mir(rev([(0, .5), (.5, .42), (.9, .2), (1, -.1), (.8, -.38), (0, -.5)], 20, 'y', 'gel', col).scale(.13, l, .11).move(x, y, .45), [box(.27, .03, .02, .006, 1, 'steel', '#8f979c', (x, y + q * l * .25, .52)) for q in (-1, 1)]))
for i, (x, y, l) in enumerate(((1.0, -.9, .8), (.72, .1 + .2, .7), (1.2, -.2, .7), (.72, -.75, .6), (1.0, -1.95, .8))): pod(f'up_ballast_{i + 1}', x, y, l, [NV, RD][i % 2])
rack('up_tower_1', m, -.5, -.4, 1.26, -1, ('chrome', SS)); m.add('up_tower_1', tube([(-.52, -.4, 1.32), (.52, -.4, 1.32)], .018, 10, mat='chrome', col=SS)); rack('up_tower_2', m, .5, -.4, 1.26, 1, ('chrome', SS)); board('up_tower_2', m, .62, -.4, 1.48); board('up_tower_3', m, -.62, -.4, 1.48, NV, mat='gel', stripe=CR); speaker('up_tower_4_top', m, -.18, -.4, 1.9, .085, RD, L=.24); speaker('up_tower_4_top', m, .18, -.4, 1.9, .085, RD, L=.24)
m.add('up_tower_5_top', tube([(0, -.42, 2.16), (0, -.5, 2.95)], [.01, .004], 7, mat='chrome'), grid_rows([[(.05 * sin(i * .9) * i / 9, -.52 - i * .07, 2.88 + s * .2 - .01 * i) for i in range(10)] for s in (-1, 0)], mat='fabric', col=RD, to=(1, 0, 0), ang=80).solid(.006))
m.add('up_hull_1', mir(box(.4, .26, .014, .005, 2, 'steel', '#c9ced2', (.7, -3.2, .0)), tube([(.7, -3.08, .2), (.7, -3.26, .02)], .013, 8, mat='chrome', col=SS))); m.add('up_hull_2', mir(tube([(1.88, y, .3 + .02 * y) for y in (.6, 1.4, 2.2, 3.0)], .02, 7, mat='tint', col='#ffffff', flat_=.5))); m.add('up_hull_3', mir(ext([(-.2, 0), (.2, 0), (.1, -.42), (-.06, -.46)], .016, .006, 2, 'yz', 'steel', '#c9ced2').move(1.9, 1.3, .02))); m.add('up_hull_4', mir(wing([(1.86, 2.6, .4, .5, 2), (2.2, 2.45, .5, .26, 2)], 'tint', '#ffffff', 7, .03, .12))); m.add('up_hull_5', wing([(-1.28, 4.72, .62, .16, 10), (0, 4.68, .62, .18, 10), (1.28, 4.72, .62, .16, 10)], 'gel', RD, 7, .05, .14))
m.export('boats/hydroplane.glb')
