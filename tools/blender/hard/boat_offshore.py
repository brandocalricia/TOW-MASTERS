# Marlowe Offshore 38: long-nosed twin-engine racer, stepped hull, bolster seats.
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from boatparts import *
reset(); m = Model(); W, K, SV = '#f0f1f0', '#121417', '#b9bfc4'; Y0 = -3.1
Ls = [line(Y0, 5.2, 0, -.42, .5, .5, 1.8, .55, 2.2), line(Y0, 5.5, .42, -.3, .58, .4, 1.6, .5, 2), line(Y0, 5.75, .78, -.16, .66, .34, 1.55, .48, 1.9), line(Y0, 5.95, 1.04, .02, .72, .28, 1.5, .45, 1.9), line(Y0, 6.0, 1.09, .06, .74, .28, 1.52, .45, 1.9), line(Y0, 6.12, 1.17, .4, .88, .3, 1.56, .42, 1.8), line(Y0, 6.3, 1.26, .76, 1.04, .32, 1.65, .4, 1.8)]
h, L = hull(Ls, [dict(k=2, col=W), dict(k=1, col=W), dict(k=2, col=W), dict(k=1, col=W), dict(k=3, bulge=.012, mat='tint', col='#ffffff'), dict(k=4, bulge=.018, mat='tint', col='#ffffff')], 46, ('gel', K)); m.add('base', h); S = L[-1]
d, C = topside(m, h, S, [(.72, -1.5), (.86, -1.38), (.93, -.9), (.94, -.2), (.92, .5), (.84, .95), (.6, 1.2), (.3, 1.28), (0, 1.3)], .1, k=10, rows=[('tint', '#ffffff')] * 2 + [('gel', W)] * 8, liner=('vinyl', '#23262b'), floormat=('deck', '#4a4f56'), lip=('rubber', K), zf=.12)
# flame-lick graphics: white and silver spears down the side, spear on the deck
for sd in ('x', '-x'):
    F = sd == '-x'
    m.add('base', decal(ext([(-3.0, -.2), (-1.4, -.2), (1.2, -.12), (3.8, .1), (1.0, -.0), (-.4, -.0), (-1.6, -.06), (-3.0, -.06)], .002, 0), h, (3, .1, .45), sd, .005, flip=F, step=.15).paint('gel', W), decal(ext([(-3.0, -.03), (-1.6, -.03), (-.4, .03), (1.4, .03), (-.2, .07), (-1.7, .03), (-3.0, .03)], .002, 0), h, (3, .1, .45), sd, .005, flip=F, step=.15).paint('gel', K))
    m.add('base', decal(text('MARLOWE', .24, shear=.32, space=1.12), h, (3, 1.7, .63), sd, .006, flip=F, step=.08).paint('gel', W), decal(text('38', .42, shear=.32), h, (3, -2.55, .53), sd, .007, flip=F, step=.1).paint('gel', W), decal(text('OFFSHORE', .1, shear=.32, space=1.5), h, (3, -1.45, .32), sd, .007, flip=F, step=.05).paint('gel', K))
bd = d; m.add('base', decal(ext([(-.32, -2.2), (0, -2.45), (.32, -2.2), (.09, .9), (0, 2.25), (-.09, .9)], .002, 0), bd, (0, 3.75, 4), 'z', .005, step=.15).paint('tint', '#ffffff'), decal(ext([(-.13, -2.1), (0, -2.2), (.13, -2.1), (.03, .7), (0, 1.5), (-.03, .7)], .002, 0), bd, (0, 3.75, 4), 'z', .008, step=.15).paint('gel', K))
b2 = BVHTree.FromBMesh(bd.bm)
def on(x, y): return b2.ray_cast(V((x, y, 4)), V((0, 0, -1)))[0]
for y in (2.2, 3.2): p = on(0, y); m.add('base', box(.46, .46, .03, .012, 3, 'gel', W if y > 3 else K, p + V((0, 0, .012))), box(.4, .4, .012, .005, 2, 'glass', '#1a1f24', p + V((0, 0, .03))), [box(.05, .03, .02, .005, 1, 'steel', SV, p + V((sx * .17, -.23, .025))) for sx in (-1, 1)])
# low wrap screens
for sx in (-1, 1): b = [(.12, 1.5), (.45, 1.45), (.78, 1.18), (.97, .6), (1.02, -.1)]; m.add('base', screen([V((sx * x, y, on(min(x, 1.05), max(y, 1.32) if x < .8 else y).z + .004 if on(min(x, 1.05), max(y, 1.32) if x < .8 else y) else 1.0)) for x, y in b], .27, .3, .92, '#1a1f24', ('gel', K), c=V((sx * .1, 0, 0)), posts=(12,)))
# cockpit: full-width dash, twin clusters, four bolster seats
m.add('base', ext(fillet([(.5, .3), (.42, .78), (.72, 1.0), (1.24, .98), (1.2, .3)], .06, 5, True), 1.6, .03, 3, 'yz', 'vinyl', '#23262b'), dash(.66, .53, .42, .885, '#1a1d21', n=6, sw=8, tilt=50), dash(.5, .53, -.42, .885, '#1a1d21', screenW=.36, sw=5, tilt=50), [p for x in (.76, .82) for p in throttle((x, .22, .62))]); m.add('wheel', wheel(.17, K, SV, 3, hubmat='steel').rot(x=64).move(.42, .24, .84), pivot=(.42, .24, .84), tilt=64); m.empty('driverSeat', (.42, -.36, .58), 0, 0, {'wheelR': .17})
for x in (-.42, .42):
    m.add('base', [p.move(x, -.36, 0) for p in bucket('#d9dcdc', '#23262b', '#d4202a', .54, 5, .66, z=.12, seat=.46)], [cushion(.13, .3, .2, .05, .02, col='#d9dcdc', at=(x + sx * .31, -.5, .95)) for sx in (-1, 1)])
    m.add('base', box(.2, .02, .06, .008, 2, 'plast', '#d4202a', (x, -.725, 1.12)))
m.add('base', cushion(1.5, .4, .16, .05, .02, 8, 'x', col='#23262b', pipe_col='#d4202a', at=(0, -1.13, .5)), box(1.5, .4, .3, .02, 2, 'gel', '#3a4047', (0, -1.13, .27)), cushion(1.5, .12, .46, .05, .02, 8, 'x', col='#23262b', pipe_col='#d4202a').rot(x=-9).move(0, -1.36, .8))
# engine hatch with twin blowers standing through it
hz = .9; m.add('base', ext(fillet([(-3.0, .84), (-2.96, .93), (-1.62, 1.0), (-1.55, .92), (-1.55, .84)], .04, 4, True), 1.72, .03, 3, 'yz', 'gel', W), [box(.012, 1.2, .012, .004, 1, 'plast', K, (x, -2.3, .975 - .0)).rot(x=0) for x in ()], [bolt(.012, (sx * .8, y, .955 + (y + 3) * .045), kind='dome') for sx in (-1, 1) for y in (-2.9, -2.45, -2.0, -1.65)])
for sx in (-1, 1):
    x = sx * .42; m.add('base', box(.42, .8, .05, .02, 2, 'plast', K, (x, -2.3, .97)), box(.3, .56, .13, .03, 3, 'steel', SV, (x, -2.3, 1.04)), [box(.31, .012, .1, .004, 1, 'steel', '#8f979c', (x, -2.52 + i * .055, 1.045)) for i in range(9)], cyl(.07, .05, 'y', .008, 22, mat='steel', col='#8f979c', at=(x, -1.98, 1.05)), cyl(.05, .04, 'y', .006, 20, mat='chrome', col=SS, at=(x, -1.95, 1.05)))
    # exhaust headers sweeping out through the hatch
    for i in range(4): m.add('base', tube(spline([(x + sx * .17, -2.5 + i * .13, 1.0), (x + sx * .27, -2.52 + i * .13, 1.04), (x + sx * .33, -2.62 + i * .12, .97)], 8), .026, 10, mat='chrome', col=['#d9c9b0', '#cfd6e6', '#d9c9b0', '#dfe3e6'][i]))
    scoop('up_engine_0_1', m, x, -2.3, 1.1, .3, .5, .13, 'gel', K); scoop('up_engine_2_3', m, x, -2.3, 1.1, .36, .58, .24, 'tint', '#ffffff'); scoop('up_engine_4', m, x, -2.3, 1.1, .4, .62, .34, 'chrome', SS)
    sterndrive(m, sx * .42, Y0, .0, 1.1, 'prop1' if sx < 0 else 'prop2', 5, K); pipes('base', m, (sx * .82, sx * 1.0), Y0, .34, .06, .2)
m.add('base', decal(text('NO INDOOR VOICE', .13, shear=.2, space=1.1), h, (0, -5, .64), 'y', .005, step=.1).paint('gel', W))
m.add('base', mir(cleat((1.12, -2.8, .84)), cleat((1.12, .9, .9)), handrail([(1.02, -1.7, .87), (1.02, -1.75, .98), (1.02, -2.6, .96), (1.02, -2.65, .84)], .014)), cleat(on(0, 5.6) + V((0, 0, .02))), tube([(0, 5.95, .82), (0, 6.05, .74), (0, 5.75, .68)], .013, 8, mat='chrome', col=SS), [box(.05, .5, .05, .012, 2, 'steel', SV, (sx * 1.12, -3.12, -.0)) for sx in ()])
# arch: airfoil legs over the bolsters, tow point on top
m.piv['tower'] = V((0, 0, .9)); AR = [(1.14, -1.1, .84, .34), (1.1, -.9, 1.3, .3), (1.0, -.62, 1.78, .27), (.8, -.44, 2.02, .25), (.45, -.4, 2.08, .24), (0, -.4, 2.09, .24)]
half = [V(a[:3]) for a in AR]; path = spline(half + [V((-p.x, p.y, p.z)) for p in reversed(half[:-1])], 41); rows = []
for i, p in enumerate(path):
    t = (path[min(40, i + 1)] - path[max(0, i - 1)]).normalized(); f = V((0, 1, 0)); f = (f - t * t.dot(f)).normalized(); u = t.cross(f); ch = lerp(.36, .23, sin(pi * i / 40)); rows.append([p + f * a + u * b for a, b in airfoil(ch, .26, 7, 0)])
m.add('tower', grid_rows(rows, True, mat='gel', col=W, to='out', ang=50, c=(0, -.7, 1.0)) if False else (lambda q: (bmesh.ops.recalc_face_normals(q.bm, faces=q.bm.faces), q)[1])(grid_rows(rows, True, mat='gel', col=W, ang=50, capa=True, capb=True)))
m.add('base', mir(box(.14, .42, .05, .02, 3, 'gel', K, (1.13, -1.1, .86)))); towtop(m); m.add('towerTop', [box(.1, .05, .05, .012, 2, 'gel', K, (x, -.29, 2.055)) for x in (-.4, .4)], [box(.085, .01, .036, .004, 1, 'lens', '#fff2d0', (x, -.262, 2.055)) for x in (-.4, .4)])
lights(m, S, ((-.95, -.0, .95),), yb=6.02, zl=.1); m.empty('stern', (0, -3.2, 0)); m.empty('spot', (0, -.46, 1.95))
# upgrades
pipes('up_engine_1', m, (-.62, .62, -.2, .2), Y0, .34, .045, .22); m.add('up_engine_3', [torus(.055, .007, 20, 6, 'y', mat='lens', col='#ff5a1f').move(sx * x, Y0 - .19, .34 + .0) for sx in (-1, 1) for x in (.82, 1.0)]); m.add('up_engine_5', [cyl(.055, .5, 'y', .02, 20, mat='tint', col='#ffffff', at=(sx * .13, -2.35, 1.02)) for sx in (-1, 1)], [cyl(.02, .05, 'y', .004, 12, mat='chrome', col=SS, at=(sx * .13, -2.08, 1.02)) for sx in (-1, 1)], [torus(.057, .006, 22, 5, 'y', mat='steel', col=SV).move(sx * .13, y, 1.02) for sx in (-1, 1) for y in (-2.5, -2.2)])
bag('up_ballast_1', m, 0, .15, .3, .5, .2, .12, '#23262b'); bag('up_ballast_2', m, 0, -.55, .3, .7, .24, .12, '#23262b'); bag('up_ballast_3', m, -.9 + .1, -.3, .2, .9, .3, .12, '#23262b'); m.add('up_ballast_4', mir(cushion(.3, 1.1, .2, .09, .03, 0, col='#23262b', at=(1.02, -2.25, 1.0)))); bag('up_ballast_5', m, 0, -1.13, 1.3, .36, .3, .6, '#23262b')
rack('up_tower_1', m, -1.13, -.86, 1.42, -1, ('gel', K)); rack('up_tower_1', m, 1.13, -.86, 1.42, 1, ('gel', K)); board('up_tower_2', m, 1.25, -.86, 1.64); board('up_tower_3', m, -1.25, -.86, 1.64, K, mat='gel', stripe=W)
for x in (-.5, .5): speaker('up_tower_4_top', m, x, -.46, 1.89, .12, K, L=.3)
m.add('up_tower_5_top', wing([(-1.15, -.75, 2.36, .22, -8), (0, -.7, 2.4, .26, -8), (1.15, -.75, 2.36, .22, -8)], 'carbon', '#2a2c30', 8, -.03, .12), [box(.02, .3, .34, .008, 2, 'tint', '#ffffff', (sx * 1.15, -.74, 2.36)) for sx in (-1, 1)], [strut([(2.08, -.45, .18), (2.4, -.7, .16)], 'gel', K, 6, .16).move(sx * .45, 0, 0) for sx in (-1, 1)])
tabs('up_hull_1', m, .95, z=-.0, w=.3, col=SV); hullbands(m, h, L, 'up_hull_2', 1, '#d4202a', 'gel', .022); hullbands(m, h, L, 'up_hull_3', 3, '#ffffff', 'tint', .03); m.add('up_hull_4', mir(box(.03, .8, .2, .01, 2, 'steel', SV, (.62, -2.65, -.35)))); m.add('up_hull_5', mir([ext([(-.02, 0), (.24, 0), (.14, .035), (0, .03)], .5, .008, 2, 'yz', 'carbon', '#2a2c30').rot(y=22).move(.78, y, -.09) for y in (-1.4, .4)]))
m.export('boats/offshore.glb')
