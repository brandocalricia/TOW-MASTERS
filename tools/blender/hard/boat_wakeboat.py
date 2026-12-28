# Ridgeline W24: pickle-fork wake boat, swept tower, touch screen, surf tabs.
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from boatparts import *
reset(); m = Model(); GR, DK, LT = '#2b3036', '#15171a', '#e4e6e4'; Y0 = -3.1
def fork(yb, w, z0, z1, nose, tr=.95): # wide bow whose corners run ahead of the middle
    return [(w * tr, Y0, z0), (w, -2.2, z0), (w, -1.0, z0), (w, .3, lerp(z0, z1, .06)), (w * .985, 1.4, lerp(z0, z1, .2)), (w * .93, 2.4, lerp(z0, z1, .45)), (w * .8, yb - .55, lerp(z0, z1, .75)), (nose + .1, yb - .1, lerp(z0, z1, .95)), (nose - .08, yb, z1), (nose * .45, yb - .09, z1), (0, yb - .13, z1)]
Ls = [line(Y0, 2.9, 0, -.38, .3, .5, 2, .6, 2.6, n=11), line(Y0, 3.05, .55, -.3, .42, .5, 2.2, .55, 2.3, n=11), fork(3.45, 1.12, -.1, .58, .34), fork(3.52, 1.17, .0, .62, .36), fork(3.72, 1.21, .34, .86, .42), fork(3.78, 1.22, .42, .9, .43), fork(3.92, 1.28, .82, 1.16, .5)]
h, L = hull(Ls, [dict(k=2, col=DK), dict(k=3, col=DK), dict(k=1, col=DK), dict(k=3, bulge=-.02, col=DK), dict(k=1, mat='tint', col='#ffffff'), dict(k=4, bulge=.025, col=LT)], 44, ('gel', DK)); m.add('base', h); S = L[-1]
d, C = topside(m, h, S, [(.86, -2.35), (1.0, -2.2), (1.06, -1.4), (1.06, -.3), (1.04, .8), (.98, 1.7), (.86, 2.5), (.66, 3.05), (.3, 3.36), (0, 3.4)], .05, zf=.1, deck=('gel', LT), liner=('vinyl', '#3a4047'), floormat=('deck', '#7f858b'), rail=('rubber', DK))
for sd in ('x', '-x'):
    m.add('base', decal(ext([(-2.2, -.13), (-.9, -.13), (.2, .06), (1.7, .16), (.1, .15), (-1.2, .02), (-2.2, .02)], .002, 0), h, (3, -.8, .62), sd, .005, flip=sd == '-x').paint('gel', GR), decal(ext([(-2.2, .035), (-1.2, .035), (.1, .165), (-.4, .165), (-1.3, .075), (-2.2, .075)], .002, 0), h, (3, -.8, .62), sd, .005, flip=sd == '-x').paint('tint', '#ffffff'))
    m.add('base', decal(text('RIDGELINE', .17, shear=.2, space=1.2), h, (3, 1.75, .72), sd, .005, flip=sd == '-x', step=.06).paint('gel', DK), decal(text('W24', .24, shear=.2), h, (3, -2.45, .2), sd, .005, flip=sd == '-x', step=.08).paint('tint', '#ffffff'))
m.add('base', decal(text('RIDGELINE', .2, shear=.2, space=1.25), h, (0, -5, .42), 'y', .005, step=.1).paint('tint', '#ffffff'))
# transom loungers and sun deck
m.add('base', box(2.16, .72, .1, .04, 3, 'gel', LT, (0, -2.72, .86)), [cushion(.66, .58, .13, .05, .02, 0, col=c, pipe_col=None, at=(x, -2.72, .955)) for x, c in ((-.7, '#eceeec'), (0, '#3a4047'), (.7, '#eceeec'))], [box(.018, .6, .02, .006, 1, 'tint', '#ffffff', (x, -2.72, 1.0)) for x in (-.35, .35)])
platform(m, 2.3, Y0 + .01, .62, .14, '#6e757c', GR)
# wraparound lounge: base and cushions follow the liner
def lounge(side, ya, yb, depth, back=True):
    n = 12; ys = [lerp(ya, yb, i / n) for i in range(n + 1)]; o = [xat(C, y) - .07 for y in ys]; out = [(x, y) for x, y in zip(o, ys)] + [(x - depth, y) for x, y in reversed(list(zip(o, ys)))]; out = [(side * x, y) for x, y in out]; out = out if side > 0 else out[::-1]
    m.add('base', fit(ext(out, .3, .02, 2, mat='gel', col='#c9cdce', at=(0, 0, .25)), m.bv), fit(ext(out, .13, .05, 4, mat='vinyl', col='#eceeec', at=(0, 0, .465)), m.bv))
    if back:
        r0 = [[V((side * (x - a), y, z)) for x, y in zip(o, ys)] for a, z in ((.0, .5), (.0, .86), (.03, .9), (.09, .9), (.13, .86), (.16, .7), (.14, .52))]; b = grid_rows(r0, mat='vinyl', col='#eceeec', paints=[('vinyl', '#eceeec')] * 4 + [('vinyl', '#3a4047'), ('vinyl', '#eceeec')], to=(-side, 0, .5), ang=60); m.add('base', b)
        for q in ([r[0] for r in r0], [r[-1] for r in r0]): e = P(); f = e.bm.faces.new([e.bm.verts.new(x) for x in q]); f.normal_update(); e.paint('vinyl', '#3a4047'); (f.normal_flip() if f.normal.y * (1 if q[0].y > sum(ys) / len(ys) else -1) < 0 else None); m.add('base', e)
        for k in (3, 6, 9): m.add('base', tube([r[k] + V((side * -.002, 0, .002)) for r in r0[2:]], .005, 5, mat='vinyl', col='#3a4047'))
lounge(-1, -2.2, .15, .5); lounge(1, -2.2, -1.15, .5); lounge(1, 1.15, 3.0, .42); lounge(-1, 1.15, 3.0, .42)
m.add('base', box(1.2, .46, .3, .02, 2, 'gel', '#c9cdce', (0, -2.02, .25)), cushion(1.2, .46, .13, .05, .02, 0, col='#eceeec', at=(0, -2.02, .465)), cushion(1.9, .13, .38, .05, .02, 0, col='#eceeec').rot(x=-8).move(0, -2.28, .72), cushion(1.9, .02, .08, .009, .0, 0, col='#25a99b' if False else '#3a4047').rot(x=-8).move(0, -2.205, .76))
m.add('base', [p.move(.62, -.72, 0) for p in bucket('#3a4047', '#eceeec', None, .52, 0, .6, z=.1, seat=.42)], box(.06, .3, .4, .02, 2, 'tint', '#ffffff', (.62, -1.03, .82)).rot(x=-9).scale(.0001) if False else None)
# helm: screens, two gauges, wheel; port console; low glass with a tint frame
for sx in (-1, 1): m.add('base', ext(fillet([(-.1, .1), (.78, .1), (.78, .9), (.55, 1.08), (.2, 1.06), (-.1, .74)], .06, 5, True), .74, .035, 3, 'yz', 'gel', '#3a4047' if sx > 0 else '#c9cdce', at=(sx * .66, 0, 0)))
m.add('base', dash(.62, .02, .66, .925, DK, screenW=.42, sw=7, tilt=48), throttle((1.0, -.28, .86)), box(.4, .02, .22, .015, 2, 'gel', LT, (-.66, -.1, .5)), box(.012, .3, .012, .003, 1, 'lens', '#25e0c0', (-.28, .4, 1.0)), box(.012, .3, .012, .003, 1, 'lens', '#25e0c0', (.28, .4, 1.0))); m.add('wheel', wheel(.18, DK, '#8f979c', 3, hubmat='steel').rot(x=56).move(.62, -.24, .87), pivot=(.62, -.24, .87), tilt=56); m.empty('driverSeat', (.62, -.72, .55), 0, 0, {'wheelR': .18})
for sx in (-1, 1): b = [(.3, .72), (.55, .78), (.86, .72), (1.05, .4), (1.12, -.5)]; m.add('base', screen([V((sx * x, y, zat(S, y) + .06 if x > .8 else 1.055 + .0 * x)) for x, y in b], .36, .3, .95, '#2a3338', ('steel', '#3a3f45'), c=V((0, 0, 0)), posts=(12,)))
# tower: broad swept forward arms, twin tube, cross beam at y = -.4
m.piv['tower'] = V((0, 0, .9)); TC = ('gel', '#1c1f23')
def arm(sx, dy, r, pts): m.add('tower', tube(spline([(sx * x, y + dy, z) for x, y, z in pts], 16), r, 12, mat=TC[0], col=TC[1], flat_=1.75, up=(1, 0, 0) if False else None))
for sx in (-1, 1):
    m.add('tower', tube(spline([(sx * 1.17, .75, .92), (sx * 1.12, .35, 1.35), (sx * 1.02, -.1, 1.8), (sx * .86, -.36, 2.04), (sx * .5, -.41, 2.1), (0, -.41, 2.1)], 22), .036, 12, mat=TC[0], col=TC[1]), tube(spline([(sx * 1.18, -.95, .9), (sx * 1.13, -.8, 1.3), (sx * 1.04, -.52, 1.75), (sx * .92, -.4, 1.98)], 14), .032, 12, mat=TC[0], col=TC[1]))
    m.add('tower', grid_rows([[V((sx * 1.135, .4, 1.28)), V((sx * 1.07, .05, 1.66)), V((sx * .985, -.2, 1.9))], [V((sx * 1.125, -.0, 1.3)), V((sx * 1.07, -.22, 1.62)), V((sx * .985, -.32, 1.86))], [V((sx * 1.128, -.72, 1.32)), V((sx * 1.05, -.55, 1.7)), V((sx * .97, -.44, 1.88))]][:2], mat='tint', col='#ffffff', to=(sx, 0, 0)).solid(.016))
    m.add('base', box(.1, .24, .035, .012, 3, 'steel', '#8f979c', (sx * 1.17, .75, .915)), box(.1, .22, .035, .012, 3, 'steel', '#8f979c', (sx * 1.18, -.95, .9)))
m.add('tower', box(1.5, .09, .035, .012, 3, 'gel', '#1c1f23', (0, -.35, 1.96)), box(1.1, .02, .012, .004, 1, 'lens', '#eaf6ff', (0, -.4, 1.948))); towtop(m, col='#c9ced2')
m.add('base', mir(cleat((1.13, -2.85, .87)), cleat((1.14, -.0, .89)), cleat((.62, 3.2, 1.12), 30)), [box(.36, .02, .05, .01, 2, 'steel', '#8f979c', (0, 3.78, .98))], [torus(.085, .012, 22, 7, 'x', mat='steel', col='#8f979c').move(sx * 1.215, -1.6, .55) for sx in ()])
for sx in (-1, 1):
    for y in (-2.0, -1.2, 1.4, 2.3): p = V((sx * (xat(S, y) - .1), y, zat(S, y) + .062)); m.add('base', torus(.043, .006, 20, 6, mat='lens', col='#25e0c0').move(*p), cyl(.04, .004, 'z', 0, 18, mat='plast', col='#08090a', at=p))
    m.add('base', speaker('base', m, sx * 1.0, -1.7, .3, .075) or None)
m.add('base', tube([(0, -1.5, -.34), (0, -2.35, -.5)], .02, 10, mat='steel'), ext([(-.1, 0), (.1, 0), (.08, -.34), (-.07, -.34)], .022, .008, 2, 'yz', 'steel').move(0, -2.75, -.27), [ext([(-.13, 0), (.13, 0), (.02, -.17), (-.1, -.17)], .014, .005, 1, 'yz', 'steel').move(0, y, -.37) for y in (-.5, 0, .5)]); m.add('prop', prop(.19, 4, 'steel', '#c9a866').move(0, -2.42, -.51), pivot=(0, -2.42, -.51))
lights(m, S, ((-.8, -.3, .3, .8),), yb=3.72, zl=.0); m.empty('stern', (0, -3.2, 0)); m.empty('spot', (0, -.44, 1.92))
m.add('base', box(.46, .3, .26, .03, 3, 'gel', '#c9cdce', (-.05, -1.3, .23)), box(.47, .31, .05, .02, 3, 'tint', '#ffffff', (-.05, -1.3, .38)), rope_coil(.15, .011, 4, '#25e0c0').move(.3, .4, .11))
# upgrades
pipes('up_engine_1', m, (-.9, .9), Y0, .3, .045); m.add('up_engine_2', [box(.3, .02, .02, .006, 1, 'chrome', SS, (sx * .72, -2.38 + .0, .5 + i * .05)) for sx in () for i in range(3)], mir([ext([(-.16, -.035), (.12, -.035), (.16, .035), (-.12, .035)], .02, .006, 2, 'yz', 'plast', '#050506').move(1.235, -2.0 + i * .24, .52) for i in range(3)], tube([(1.245, -2.18, .47), (1.245, -1.3, .47), (1.245, -1.26, .56), (1.245, -2.14, .56)], .008, 6, True, mat='chrome', col=SS))); scoop('up_engine_3', m, 0, -2.74, .92, .6, .6, .2, 'carbon', '#2a2c30'); pipes('up_engine_4', m, (-.7, .7), Y0, .3, .06, .28); m.add('up_engine_5', mir(scoop.__call__ and rev([(.0, .2), (.05, .18), (.075, .1), (.08, -.15), (.07, -.2), (.06, -.2), (.05, -.1), (0, -.1)], 20, 'y', 'carbon', '#2a2c30').move(.56, -2.74, 1.1), box(.05, .2, .14, .015, 2, 'carbon', '#2a2c30', (.56, -2.74, 1.01))))
bag('up_ballast_1', m, 0, 1.7, .6, .9, .26, .1, '#1c1f23'); bag('up_ballast_2', m, .1, -1.6, .5, .3, .2, .1, '#1c1f23'); bag('up_ballast_3', m, 0, 2.6, .5, .7, .28, .1, '#1c1f23'); bag('up_ballast_4', m, -.05, -.35, .5, .8, .24, .1, '#1c1f23'); m.add('up_ballast_5', mir(cushion(.34, 1.0, .4, .14, .05, 0, col='#25a99b' if False else '#1c1f23', at=(1.02, -2.4, 1.08)), [box(.35, .03, .01, .003, 1, 'tint', '#ffffff', (1.02, -2.4 + q, 1.33)) for q in (-.25, .25)]))
rack('up_tower_1', m, -1.13, -.45, 1.4, -1); rack('up_tower_1', m, 1.13, -.45, 1.4, 1); board('up_tower_2', m, 1.25, -.45, 1.62, '#ffffff'); board('up_tower_3', m, -1.25, -.45, 1.62, '#e8ece9', mat='gel')
for x in (-.62, .62): speaker('up_tower_3_top', m, x, -.5, 1.84, .125, '#1c1f23', L=.32)
for x in (-.32, .32): speaker('up_tower_4_top', m, x, -.5, 1.86, .1, '#1c1f23', L=.3)
rows = [[(x, y, 2.17 + .06 * (1 - (x / 1.05) ** 2)) for x in [lerp(-1.05, 1.05, i / 12) for i in range(13)]] for y in [lerp(-1.75, -.3, j / 8) for j in range(9)]]; m.add('up_tower_5_top', grid_rows(rows, mat='fabric', col='#1c1f23', to='up', ang=80).solid(.014), mir(tube([(1.04, -1.75, 2.17), (1.04, -.3, 2.17), (.8, -.38, 2.06)], .015, 9, mat='gel', col='#1c1f23')), box(2.0, .03, .03, .01, 2, 'tint', '#ffffff', (0, -1.75, 2.19)))
tabs('up_hull_1', m, .82, z=-.12, w=.42); m.add('up_hull_2', mir(box(.03, .34, .3, .012, 2, 'steel', '#aeb4b8', (1.2, -3.2, .1)))); hullbands(m, h, L, 'up_hull_3', 2, '#ffffff', 'tint', .024); m.add('up_hull_4', mir(box(.03, .9, .17, .01, 2, 'steel', '#c9ced2', (.7, -2.6, -.3)))); hullbands(m, h, L, 'up_hull_5', 4, '#ffffff', 'tint', .026)
m.nodes['base'] = flat(m.nodes['base']); m.export('boats/wakeboat.glb')
