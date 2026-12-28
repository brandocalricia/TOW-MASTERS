# Vantano Turbo 86: closed-bow direct-drive ski boat, metal flake, brown velour and stripes.
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from boatparts import *
reset(); m = Model(); CR, OR, YE, BR = '#efe6cf', '#d8641c', '#f0b42a', '#4a2415'; Y0 = -3.1
Ls = [line(Y0, 2.35, 0, -.3, .3, .5, 2, .62, 2.4), line(Y0, 2.5, .5, -.2, .38, .4, 1.7, .55, 2.2), line(Y0, 2.68, .96, -.06, .46, .32, 1.6, .5, 2), line(Y0, 2.76, 1.02, .0, .5, .32, 1.6, .5, 2), line(Y0, 2.88, 1.06, .22, .59, .34, 1.65, .45, 2), line(Y0, 2.93, 1.07, .29, .62, .34, 1.66, .45, 2), line(Y0, 2.97, 1.08, .35, .65, .34, 1.67, .45, 2), line(Y0, 3.01, 1.09, .4, .675, .34, 1.68, .45, 2), line(Y0, 3.1, 1.12, .6, .78, .36, 1.75, .4, 2)]
FL = dict(mat='flake', col='#ffffff')
h, L = hull(Ls, [dict(k=2, col=CR), dict(k=2, col=CR), dict(k=1, col=CR), dict(k=2, bulge=.01, **FL), dict(k=1, col=BR), dict(k=1, col=OR), dict(k=1, col=YE), dict(k=3, bulge=.014, **FL)], 36, ('flake', '#ffffff')); m.add('base', h); S = L[-1]
bands = [('flake', '#ffffff'), ('flake', '#ffffff'), ('gel', BR), ('gel', OR), ('gel', YE), ('gel', CR), ('gel', CR), ('gel', CR), ('gel', CR), ('gel', CR), ('gel', CR), ('gel', CR), ('gel', CR), ('gel', CR), ('gel', CR), ('gel', CR), ('gel', CR), ('gel', CR), ('gel', CR), ('gel', CR), ('gel', CR), ('gel', CR), ('gel', CR), ('gel', CR)]
d, C = topside(m, h, S, [(.86, -2.55), (.94, -2.4), (.96, -1.6), (.96, -.6), (.94, .1), (.86, .55), (.6, .78), (.3, .84), (0, .85)], .07, k=24, rows=bands, lip=('chrome', SS), liner=('vinyl', '#7a4526'), floormat=('fabric', '#8a4a22'), zf=.08)
# raised spine on the foredeck, vents and hatch
dk = d; m.add('base', decal(ext([(-.2, -1.0), (.2, -1.0), (.05, .95), (-.05, .95)], .002, 0), dk, (0, 1.85, 3), 'z', .004).paint('flake', '#ffffff'), decal(ext([(-.23, -1.0), (-.21, -1.0), (-.055, .98), (-.07, .98)], .002, 0), dk, (0, 1.85, 3), 'z', .004).paint('gel', YE), decal(ext([(.21, -1.0), (.23, -1.0), (.07, .98), (.055, .98)], .002, 0), dk, (0, 1.85, 3), 'z', .004).paint('gel', YE))
bd = BVHTree.FromBMesh(dk.bm)
for sx in (-1, 1):
    for i in range(6): p = bd.ray_cast(V((sx * .5, 1.15 + i * .075, 3)), V((0, 0, -1))); m.add('base', box(.24, .035, .022, .008, 2, 'chrome', SS).rot(x=-28).move(*(p[0] + V((0, 0, .008)))))
for sd in ('x', '-x'):
    m.add('base', decal(text('VANTANO', .21, shear=.3, space=1.15), h, (3, 1.0, .53), sd, .004, flip=sd == '-x', step=.06).paint('gel', CR), decal(text('TURBO 86', .1, shear=.3), h, (3, -2.3, .5), sd, .004, flip=sd == '-x', step=.06).paint('gel', YE), decal(text('TURBO', .13, shear=.3, space=1.2), h, (3, -2.3, .135), sd, .004, flip=sd == '-x', step=.06).paint('gel', YE))
m.add('base', decal(text('VANTANO', .24, shear=.3, space=1.2), h, (0, -5, .42), 'y', .004, step=.1).paint('gel', YE), decal(text('GLIDE  OR  DIE', .08), h, (0, -5, .22), 'y', .004, step=.1).paint('gel', CR))
# wraparound screen, smoked
pth = [V((x, y, zat(S, y) + .085)) for x, y in [(.99, -.45), (.97, .1), (.86, .62), (.55, .92), (0, 1.0)]]; m.add('base', screen(pth + [V((-p.x, p.y, p.z)) for p in reversed(pth[:-1])], .36, .34, .9, '#3a2c22', posts=(8, 17), n=26, c=V((0, 0, 0))))
# dash with a full row of dials
m.add('base', ext(fillet([(.05, .5), (.05, .72), (.28, .86), (.72, .84), (.72, .5)], .04, 4, True), 1.72, .03, 3, 'yz', 'vinyl', BR, at=(0, 0, 0)), dash(.62, .125, .45, .745, wood='#6b3a1c', n=5, sw=6, tilt=58), box(.5, .02, .1, .01, 2, 'wood', '#6b3a1c', (-.45, .04, .62)), throttle((.88, -.15, .6))); m.add('wheel', wheel(.18, BR, SS, 3).rot(x=60).move(.45, -.1, .72), pivot=(.45, -.1, .72), tilt=60); m.empty('driverSeat', (.45, -.72, .44), 0, 0, {'wheelR': .18})
for x in (.45, -.45): m.add('base', [p.move(x, -.72, 0) for p in bucket(BR, '#c98a4a', YE, .5, 6, .56, z=.08)])
m.add('base', cushion(1.6, .48, .16, .05, .02, 10, 'x', col='#c98a4a', pipe_col=YE, at=(0, -2.2, .4)), box(1.6, .46, .24, .02, 2, 'vinyl', BR, (0, -2.2, .2)), cushion(1.6, .13, .4, .05, .02, 10, 'x', col='#c98a4a', pipe_col=YE).rot(x=-9).move(0, -2.45, .62))
# engine box with louvres, right behind the chairs
m.add('base', ext(fillet([(-1.72, .08), (-1.72, .5), (-1.6, .58), (-1.12, .58), (-1.04, .5), (-1.04, .08)], .05, 4, True), .58, .03, 3, 'yz', 'flake', '#ffffff'), [box(.36, .02, .014, .005, 1, 'plast', BLK, (0, -1.56 + i * .05, .584)) for i in range(5)], [box(.02, .3, .02, .006, 1, 'chrome', SS, (sx * .27, -1.38, .585)) for sx in (-1, 1)])
# pylon out of the engine box: extended, braced to the deck
m.piv['tower'] = V((0, 0, .58)); PY = ('chrome', SS); m.add('tower', tube([(0, -1.16, .56), (0, -.95, .9), (0, -.4, 2.08)] if False else [(0, -1.0, .56), (0, -.4, 2.08)], [.042, .03], 16, mat=PY[0], col=PY[1]), mir(tube([(.92, .15, .78), (.03, -.42, 2.0)], .018, 10, mat=PY[0], col=PY[1]), tube([(.94, -1.75, .7), (.03, -.44, 1.93)], .018, 10, mat=PY[0], col=PY[1]))); towtop(m, col=SS, mat='chrome')
m.add('base', cyl(.09, .03, 'z', .01, 24, mat='chrome', col=SS, at=(0, -1.0, .6)), mir(box(.07, .1, .02, .006, 2, 'chrome', SS, (.93, .15, zat(S, .15) + .1)), box(.07, .1, .02, .006, 2, 'chrome', SS, (.95, -1.75, zat(S, -1.75) + .1))))
# hardware: lifting rings, ski tow eye, whale-tail plate, side exhausts, underwater gear
m.add('base', mir(cleat((.98, -2.75, .67), 0, .9), handrail([(.93, -2.9, .67), (.93, -2.95, .78), (.6, -3.0, .78), (.6, -2.95, .67)], .013)), cleat((0, 2.75, .84)), tube([(0, 2.92, .6), (0, 3.02, .52), (0, 2.8, .47)], .012, 8, mat='chrome', col=SS))
platform(m, 1.8, Y0 + .01, .48, .1, '#8a5a2c', BR); m.add('base', tube([(0, -1.6, -.24), (0, -2.55, -.4)], .02, 10, mat='chrome', col=SS), box(.02, .1, .14, .006, 1, 'steel', '#b89a5a', (0, -2.4, -.32)), ext([(-.09, 0), (.09, 0), (.07, -.3), (-.07, -.3)], .02, .007, 2, 'yz', 'steel', '#b89a5a').move(0, -2.86, -.2), [ext([(-.12, 0), (.12, 0), (.03, -.17), (-.09, -.17)], .012, .004, 1, 'yz', 'steel', '#b89a5a').move(0, y, -.29) for y in (-.4, .0, .4)])
m.add('prop', prop(.17, 3, 'steel', '#c9a050').move(0, -2.62, -.405), pivot=(0, -2.62, -.405)); pipes('base', m, (-.55, .55), Y0, .3, .042, .16)
lights(m, S, ((-.72, .72),), zl=.0); m.empty('stern', (0, -3.2, 0)); m.empty('spot', (0, -.42, 1.95))
# a cassette deck, a wooden slalom ski and a cooler
m.add('base', box(.2, .02, .06, .005, 1, 'plast', '#0c0d0f', (-.45, .025, .625)), box(.1, .004, .024, .002, 1, 'lens', '#ffb02e', (-.45, .013, .63)), ext([(.06 * (1 - max(0, t) ** 3) ** .5 * k, t * .75) for k, r in ((1, 1), (-1, -1)) for t in [r * (i / 9 - 1) for i in range(19)]], .02, .007, 2, 'xy', 'wood', '#c98a4a').rot(y=70).move(-.88, -1.55, .55))
# upgrades
scoop('up_engine_1_2', m, 0, -1.4, .58, .34, .44, .16, 'flake', '#ffffff'); scoop('up_engine_3', m, 0, -1.4, .58, .46, .56, .27, 'chrome', SS); pipes('up_engine_2', m, (-.72, .72), Y0, .3, .055, .3)
for sx in (-1, 1): # side pipes and the turbo pair
    p = tube(spline([(sx * .27, -1.2, .4), (sx * .42, -1.2, .4), (sx * .46, -1.4, .36), (sx * .46, -1.75, .3)], 14), .04, 14, mat='chrome', col=SS); m.add('up_engine_4', p)
    m.add('up_engine_5', rev([(.04, .06), (.075, .06), (.105, .03), (.11, 0), (.1, -.035), (.05, -.05), (0, -.05)], 24, 'x', 'steel', '#c9ced2').move(sx * .2, -1.12, .72), torus(.085, .032, 24, 10, 'x', mat='steel', col='#b9bec2').move(sx * .15, -1.12, .72), tube(spline([(sx * .15, -1.03, .72), (sx * .12, -.98, .66), (sx * .1, -1.1, .56)], 8), .028, 10, mat='chrome', col=SS))
bag('up_ballast_1', m, 0, -.35, .3, .6, .16, .08, OR); bag('up_ballast_2', m, -.68, -1.4, .32, .7, .22, .08, OR); bag('up_ballast_3', m, .68, -1.4, .32, .7, .22, .08, OR); bag('up_ballast_4', m, 0, .1, .5, .36, .2, .08, OR); bag('up_ballast_5', m, 0, -2.78, 1.4, .36, .22, .68, OR)
def fork(node, sx): # ski racks clamped to the braces
    for t in (.3, .55): p = V((sx * lerp(.94, .03, t), lerp(-1.75, -.44, t), lerp(.7, 1.93, t))); m.add(node + ('_mast' if False else ''), tube(fillet([tuple(p), tuple(p + V((sx * .2, 0, .02))), tuple(p + V((sx * .22, 0, .13)))], .03), .012, 8, mat='chrome', col=SS))
rack('up_tower_1', m, -.66, -1.35, 1.12, -1, ('chrome', SS)); rack('up_tower_2', m, .66, -1.35, 1.12, 1, ('chrome', SS)); board('up_tower_2', m, .78, -1.35, 1.32, OR, mat='gel', stripe=CR); board('up_tower_3', m, -.78, -1.35, 1.32, YE, mat='gel', stripe=BR)
speaker('up_tower_4_top', m, -.17, -.44, 1.88, .085, 'chrome' and '#c9ced2'); speaker('up_tower_4_top', m, .17, -.44, 1.88, .085, '#c9ced2'); m.add('up_tower_5_top', tube([(.05, -.45, 2.1), (.07, -.8, 2.72)], [.009, .003], 6, mat='chrome'), ext([(0, 0), (-.46, .1), (0, .2)], .006, .001, 1, 'yz', 'fabric', OR).move(.066, -.72, 2.5), ext([(0, .06), (-.3, .1), (0, .14)], .008, .001, 1, 'yz', 'fabric', YE).move(.066, -.72, 2.5))
tabs('up_hull_1', m, .74, z=-.12); hullbands(m, h, L, 'up_hull_2', 1, OR, 'gel', .022); m.add('up_hull_3', mir(box(.03, .7, .15, .01, 2, 'steel', '#b89a5a', (.6, -2.65, -.23)))); hullbands(m, h, L, 'up_hull_4', 2, YE, 'gel', .024)
for sd in ('x', '-x'): m.add('up_hull_5', [decal(ext([(-.5 + i * .16, -.12), (-.42 + i * .16, -.12), (-.3 + i * .16, .12), (-.38 + i * .16, .12)], .002, 0), h, (3, -1.35, .52), sd, .004, flip=sd == '-x').paint('gel', [YE, OR, BR][i % 3]) for i in range(5)])
m.export('boats/eighties.glb')
